import pytest
from django.core.cache import cache
from django.core.management import call_command

from discovery.models import OvertureImport, OverturePlace
from discovery.overture import importer
from discovery.overture.importer import IMPORT_LOCK_KEY, run_import

LOCMEM = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}


@pytest.fixture(autouse=True)
def _env(monkeypatch, settings):
    settings.CACHES = LOCMEM
    cache.clear()
    monkeypatch.setattr(importer, "latest_release", lambda: "r1")
    yield
    cache.clear()


def _seed(release="r0", row_count=None):
    OverturePlace.objects.create(
        gers_id="old",
        name="Antigo",
        name_normalized="antigo",
        lat=0,
        lng=0,
        confidence=0.9,
        release=release,
    )
    if row_count is not None:
        OvertureImport.objects.create(
            release=release, status=OvertureImport.Status.SUCCESS, row_count=row_count
        )


@pytest.mark.django_db
def test_first_import_success(overture_fixture_glob):
    rec = run_import(source_glob=overture_fixture_glob)
    assert rec.status == OvertureImport.Status.SUCCESS
    assert rec.release == "r1"
    assert rec.row_count == 2
    assert rec.full is True
    assert rec.finished_at is not None
    assert OverturePlace.objects.count() == 2


@pytest.mark.django_db
def test_same_release_is_skipped(overture_fixture_glob, monkeypatch):
    run_import(source_glob=overture_fixture_glob)
    calls = []
    monkeypatch.setattr(importer, "load_release", lambda *a, **k: calls.append(a))
    rec = run_import(source_glob=overture_fixture_glob)
    assert rec.status == OvertureImport.Status.SKIPPED
    assert calls == []


@pytest.mark.django_db
def test_force_reimports_same_release(overture_fixture_glob):
    run_import(source_glob=overture_fixture_glob)
    rec = run_import(source_glob=overture_fixture_glob, force=True)
    assert rec.status == OvertureImport.Status.SUCCESS


@pytest.mark.django_db
def test_sanity_abort_keeps_table(overture_fixture_glob):
    _seed(row_count=100)
    rec = run_import(source_glob=overture_fixture_glob)
    assert rec.status == OvertureImport.Status.FAILED
    assert "sanity" in rec.error
    assert list(OverturePlace.objects.values_list("gers_id", flat=True)) == ["old"]


@pytest.mark.django_db
def test_schema_change_marks_failed_and_keeps_table(tmp_path):
    import duckdb

    _seed()
    bad = tmp_path / "bad.parquet"
    duckdb.sql(f"COPY (SELECT 1 AS id) TO '{bad}' (FORMAT parquet)")
    rec = run_import(source_glob=str(bad))
    assert rec.status == OvertureImport.Status.FAILED
    assert rec.error
    assert list(OverturePlace.objects.values_list("gers_id", flat=True)) == ["old"]
    assert cache.get(IMPORT_LOCK_KEY) is None  # lock released after failure


@pytest.mark.django_db
def test_concurrent_run_is_skipped(overture_fixture_glob):
    cache.set(IMPORT_LOCK_KEY, 1)
    rec = run_import(source_glob=overture_fixture_glob)
    assert rec.status == OvertureImport.Status.SKIPPED
    assert "locked" in rec.error
    assert OverturePlace.objects.count() == 0


@pytest.mark.django_db
def test_bbox_run_skips_sanity_and_records_full_false(overture_fixture_glob):
    from discovery.sources.base import BBox

    _seed(row_count=100)
    rec = run_import(
        source_glob=overture_fixture_glob,
        bbox=BBox(south=-3.2, west=-60.1, north=-3.0, east=-59.9),
        allow_partial=True,
    )
    assert rec.status == OvertureImport.Status.SUCCESS
    assert rec.full is False
    # A partial (bbox) import never marks the release as fully imported.
    assert run_import(source_glob=overture_fixture_glob).status != (
        OvertureImport.Status.SKIPPED
    )


@pytest.mark.django_db
def test_task_returns_status(overture_fixture_glob, monkeypatch):
    from discovery.tasks import import_overture_places

    monkeypatch.setattr(
        importer, "_default_source_glob", lambda release: overture_fixture_glob
    )
    assert import_overture_places.apply().get() == "success"


@pytest.mark.django_db
def test_command_passes_args(monkeypatch):
    seen = {}

    def fake_run_import(**kwargs):
        seen.update(kwargs)
        return OvertureImport(release="r9", status=OvertureImport.Status.SUCCESS)

    monkeypatch.setattr(
        "discovery.management.commands.import_overture.run_import", fake_run_import
    )
    call_command(
        "import_overture",
        "--release",
        "r9",
        "--force",
        "--partial",
        "--bbox=-3.2,-60.1,-3.0,-59.9",
    )
    assert seen["release"] == "r9"
    assert seen["force"] is True
    assert (seen["bbox"].south, seen["bbox"].east) == (-3.2, -59.9)


@pytest.mark.django_db
def test_cache_down_marks_failed_not_stuck_running(overture_fixture_glob, monkeypatch):
    def boom(*args, **kwargs):
        raise ConnectionError("valkey down")

    monkeypatch.setattr(importer.cache, "add", boom)
    rec = run_import(source_glob=overture_fixture_glob)
    assert rec.status == OvertureImport.Status.FAILED
    assert "valkey down" in rec.error
    assert not OvertureImport.objects.filter(
        status=OvertureImport.Status.RUNNING
    ).exists()


@pytest.mark.django_db
def test_partial_import_refused_without_explicit_opt_in(overture_fixture_glob):
    """A --bbox run must not wipe a full Brazil table by accident."""
    from discovery.sources.base import BBox

    _seed(release="r1", row_count=100)
    rec = run_import(
        source_glob=overture_fixture_glob,
        bbox=BBox(south=-3.2, west=-60.1, north=-3.0, east=-59.9),
    )
    assert rec.status == OvertureImport.Status.FAILED
    assert "partial" in rec.error
    assert list(OverturePlace.objects.values_list("gers_id", flat=True)) == ["old"]


@pytest.mark.django_db
def test_partial_import_invalidates_full_marker(overture_fixture_glob):
    """After an allowed partial load, the next weekly run must reimport in full."""
    from discovery.sources.base import BBox

    run_import(source_glob=overture_fixture_glob)  # full success for r1
    run_import(
        source_glob=overture_fixture_glob,
        bbox=BBox(south=-3.2, west=-60.1, north=-3.0, east=-59.9),
        allow_partial=True,
    )
    assert run_import(source_glob=overture_fixture_glob).status == (
        OvertureImport.Status.SUCCESS
    )


def test_command_bbox_requires_partial_flag():
    from django.core.management.base import CommandError

    with pytest.raises(CommandError, match="--partial"):
        call_command("import_overture", "--bbox=-3.2,-60.1,-3.0,-59.9")


@pytest.mark.django_db
def test_release_listing_failure_is_recorded(monkeypatch):
    from discovery.overture.extract import OvertureExtractError

    def down():
        raise OvertureExtractError("cannot list Overture releases: timeout")

    monkeypatch.setattr(importer, "latest_release", down)
    rec = run_import()
    assert rec.status == OvertureImport.Status.FAILED
    assert rec.release == "unknown"
    assert "cannot list" in rec.error


@pytest.mark.django_db
def test_invalid_release_name_is_refused():
    rec = run_import(release="2026-11-18.0'; DROP TABLE x; --")
    assert rec.status == OvertureImport.Status.FAILED
    assert "invalid release" in rec.error


@pytest.mark.django_db
def test_stale_running_import_is_marked_failed_and_lock_freed(overture_fixture_glob):
    from datetime import timedelta

    from django.utils import timezone

    stale = OvertureImport.objects.create(release="r0")
    OvertureImport.objects.filter(pk=stale.pk).update(
        started_at=timezone.now() - timedelta(hours=2)
    )
    cache.set(IMPORT_LOCK_KEY, 1)  # left behind by the killed run

    rec = run_import(source_glob=overture_fixture_glob)

    stale.refresh_from_db()
    assert stale.status == OvertureImport.Status.FAILED
    assert "stale" in stale.error
    assert rec.status == OvertureImport.Status.SUCCESS


def test_task_has_hard_time_limit_below_lock_ttl():
    from discovery.tasks import import_overture_places

    assert import_overture_places.time_limit is not None
    assert import_overture_places.soft_time_limit < import_overture_places.time_limit
    assert import_overture_places.time_limit < importer.IMPORT_LOCK_TTL_SECONDS
