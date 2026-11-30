import pytest

from discovery.models import OverturePlace
from discovery.overture.extract import extract_places
from discovery.overture.load import load_release
from discovery.tests.conftest import write_overture_fixture

PRACA_ROWS = [
    (
        "praca",
        "Praça São Sebastião",
        0.95,
        "public_plaza",
        "public_plaza",
        "BR",
        "meta",
        None,
        -3.1305,
        -60.0235,
    ),
    (
        "pizza",
        "Pizzaria do Largo",
        0.9,
        "restaurant",
        "pizza_restaurant",
        "BR",
        "meta",
        None,
        -3.1301,
        -60.0231,
    ),
]


def _extracted(tmp_path, rows=PRACA_ROWS):
    src = write_overture_fixture(tmp_path / "src.parquet", rows)
    out = tmp_path / "out.parquet"
    extract_places("r2", out, source_glob=src)
    return out


def _old_row():
    return OverturePlace.objects.create(
        gers_id="old",
        name="Antigo",
        name_normalized="antigo",
        lat=0,
        lng=0,
        confidence=0.9,
        release="r1",
    )


@pytest.mark.django_db
def test_load_replaces_all_rows(tmp_path):
    _old_row()
    n = load_release(_extracted(tmp_path), "r2")
    assert n == 2
    assert set(OverturePlace.objects.values_list("gers_id", flat=True)) == {
        "praca",
        "pizza",
    }
    assert set(OverturePlace.objects.values_list("release", flat=True)) == {"r2"}


@pytest.mark.django_db
def test_load_computes_normalized_and_categories(tmp_path):
    load_release(_extracted(tmp_path), "r2")
    praca = OverturePlace.objects.get(gers_id="praca")
    assert praca.name_normalized == "praca sao sebastiao"
    assert "|leisure.park|" in praca.categories
    pizza = OverturePlace.objects.get(gers_id="pizza")
    assert pizza.categories.startswith("|catering.restaurant.pizza|")
    assert pizza.locality == "Manaus"
    assert pizza.phone == "+55 92 3232-1234"


@pytest.mark.django_db
def test_load_failure_keeps_old_rows(tmp_path):
    _old_row()
    bad = tmp_path / "bad.parquet"
    bad.write_bytes(b"not a parquet file")
    with pytest.raises(Exception):
        load_release(bad, "r2")
    assert list(OverturePlace.objects.values_list("gers_id", flat=True)) == ["old"]


@pytest.mark.django_db
def test_load_truncates_overlong_strings(tmp_path):
    rows = [("long", "N" * 400, 0.9, "bar", "bar", "BR", "meta", None, -3.13, -60.02)]
    load_release(_extracted(tmp_path, rows), "r2")
    assert len(OverturePlace.objects.get(gers_id="long").name) == 300


def test_vacuum_failure_after_commit_does_not_raise(monkeypatch):
    """Data is already committed; a VACUUM hiccup must not mark the import failed."""
    from discovery.overture import load

    class FailingCursor:
        def __enter__(self):
            return self

        def __exit__(self, *exc):
            return False

        def execute(self, sql):
            raise RuntimeError("vacuum boom")

    monkeypatch.setattr(load.connection, "cursor", lambda: FailingCursor())
    load._vacuum_analyze("discovery_overture_place")  # must not raise
