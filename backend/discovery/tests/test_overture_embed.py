import pytest
from django.test import override_settings

from discovery.embedding.model import MODEL_NAME, place_embedding_text, text_hash
from discovery.models import OvertureEmbedding, OverturePlace
from discovery.overture import embed
from discovery.overture.embed import embed_batch, prune_orphans


class FakeEmbed:
    def __init__(self):
        self.texts: list[str] = []

    def __call__(self, texts):
        self.texts.extend(texts)
        return [[0.1] * 384 for _ in texts]


def make(gers_id, name="Lugar", category="bar", locality="Manaus"):
    return OverturePlace.objects.create(
        gers_id=gers_id,
        name=name,
        name_normalized=name.lower(),
        lat=-3.13,
        lng=-60.02,
        overture_category=category,
        locality=locality,
        confidence=0.9,
        release="r1",
        embed_hash=text_hash(place_embedding_text(name, category, locality)),
    )


def embedded(place, model=MODEL_NAME):
    OvertureEmbedding.objects.create(
        gers_id=place.gers_id,
        text_hash=place.embed_hash,
        model=model,
        embedding=[0.1] * 384,
    )


@pytest.mark.django_db
def test_embed_batch_embeds_only_missing():
    a = make("a", "Bar A")
    make("b", "Bar B")
    make("c", "Bar C")
    embedded(a)
    fake = FakeEmbed()
    assert embed_batch(embed_fn=fake) == 2
    assert sorted(fake.texts) == ["Bar B · bar · Manaus", "Bar C · bar · Manaus"]
    assert OvertureEmbedding.objects.count() == 3
    assert embed_batch(embed_fn=fake) == 0  # nothing left


@pytest.mark.django_db
def test_renamed_place_is_reembedded_and_removed_is_pruned():
    keep, renamed, gone = make("keep"), make("ren", "Antigo"), make("gone")
    for p in (keep, renamed, gone):
        embedded(p)
    OverturePlace.objects.filter(pk=renamed.pk).update(
        name="Novo Nome",
        embed_hash=text_hash(place_embedding_text("Novo Nome", "bar", "Manaus")),
    )
    gone.delete()

    fake = FakeEmbed()
    assert embed_batch(embed_fn=fake) == 1
    assert fake.texts == ["Novo Nome · bar · Manaus"]
    assert prune_orphans() == 1
    assert set(OvertureEmbedding.objects.values_list("gers_id", flat=True)) == {
        "keep",
        "ren",
    }


@pytest.mark.django_db
def test_model_change_reembeds():
    p = make("a")
    embedded(p, model="old-model")
    assert embed_batch(embed_fn=FakeEmbed()) == 1
    assert OvertureEmbedding.objects.get(gers_id="a").model == MODEL_NAME


@pytest.mark.django_db
def test_batch_limit_and_requeue(monkeypatch):
    from discovery import tasks

    for i in range(3):
        make(f"p{i}", f"Bar {i}")
    monkeypatch.setattr(embed, "EMBED_BATCH_SIZE", 2)
    monkeypatch.setattr(tasks, "EMBED_BATCH_SIZE", 2)
    monkeypatch.setattr(embed, "embed_texts", FakeEmbed())
    queued = []
    monkeypatch.setattr(
        tasks.embed_overture_places, "apply_async", lambda **kw: queued.append(kw)
    )
    assert tasks.embed_overture_places.run() == 2  # full batch → re-enqueue
    assert queued == [{"queue": "overture"}]
    assert tasks.embed_overture_places.run() == 1  # partial → done, prune
    assert len(queued) == 1


@pytest.mark.django_db
def test_load_sets_embed_hash(tmp_path, overture_fixture_glob):
    from discovery.overture.extract import extract_places
    from discovery.overture.load import load_release

    out = tmp_path / "out.parquet"
    extract_places("r1", out, source_glob=overture_fixture_glob)
    load_release(out, "r1")
    teatro = OverturePlace.objects.get(gers_id="teatro")
    assert teatro.embed_hash == text_hash("Teatro Amazonas · music venue · Manaus")


@pytest.mark.django_db
@pytest.mark.parametrize("enabled", [True, False])
def test_import_triggers_embedding_only_when_enabled(
    enabled, monkeypatch, overture_fixture_glob, settings
):
    from django.core.cache import cache

    from discovery import tasks
    from discovery.overture import importer

    settings.CACHES = {
        "default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}
    }
    cache.clear()
    monkeypatch.setattr(importer, "latest_release", lambda: "r1")
    queued = []
    monkeypatch.setattr(
        tasks.embed_overture_places, "apply_async", lambda **kw: queued.append(kw)
    )
    with override_settings(DISCOVERY_SEMANTIC_ENABLED=enabled):
        importer.run_import(source_glob=overture_fixture_glob)
    assert queued == ([{"queue": "overture"}] if enabled else [])


@pytest.mark.django_db
def test_embedding_trigger_failure_keeps_import_success(
    monkeypatch, overture_fixture_glob, settings
):
    from django.core.cache import cache

    from discovery import tasks
    from discovery.models import OvertureImport
    from discovery.overture import importer

    settings.CACHES = {
        "default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}
    }
    cache.clear()
    monkeypatch.setattr(importer, "latest_release", lambda: "r1")

    def broker_down(**kwargs):
        raise ConnectionError("broker down")

    monkeypatch.setattr(tasks.embed_overture_places, "apply_async", broker_down)
    with override_settings(DISCOVERY_SEMANTIC_ENABLED=True):
        rec = importer.run_import(source_glob=overture_fixture_glob)
    rec.refresh_from_db()
    assert rec.status == OvertureImport.Status.SUCCESS


@pytest.mark.django_db
def test_command_sync_embeds_everything_and_prunes(monkeypatch):
    from django.core.management import call_command

    for i in range(5):
        make(f"p{i}", f"Bar {i}")
    orphan = make("orphan")
    embedded(orphan)
    orphan.delete()
    monkeypatch.setattr(embed, "embed_texts", FakeEmbed())
    call_command("embed_overture", "--sync", "--batch-size=2")
    assert OvertureEmbedding.objects.count() == 5


def test_command_default_enqueues(monkeypatch):
    from django.core.management import call_command

    from discovery import tasks

    queued = []
    monkeypatch.setattr(
        tasks.embed_overture_places, "apply_async", lambda **kw: queued.append(kw)
    )
    call_command("embed_overture")
    assert queued == [{"queue": "overture"}]


@pytest.mark.django_db
def test_first_load_on_blank_hash_rows_is_not_redone_after_next_import():
    """Rows imported before embed_hash existed have it blank: the vector must be
    stored under the real text hash (and the row backfilled), so the next weekly
    load — which writes real hashes — does not re-embed everything."""
    p = OverturePlace.objects.create(
        gers_id="old",
        name="Bar Velho",
        name_normalized="bar velho",
        lat=-3.13,
        lng=-60.02,
        overture_category="bar",
        locality="Manaus",
        confidence=0.9,
        release="r1",
        embed_hash="",
    )
    real = text_hash(place_embedding_text("Bar Velho", "bar", "Manaus"))

    assert embed_batch(embed_fn=FakeEmbed()) == 1
    assert OvertureEmbedding.objects.get(gers_id="old").text_hash == real
    p.refresh_from_db()
    assert p.embed_hash == real

    # Next weekly load writes the real hash: nothing to redo.
    OverturePlace.objects.filter(pk=p.pk).update(embed_hash=real)
    assert embed_batch(embed_fn=FakeEmbed()) == 0
