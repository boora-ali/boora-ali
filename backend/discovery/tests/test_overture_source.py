import pytest

from discovery.category_map import normalize_text
from discovery.dedupe import merge_cross_source
from discovery.models import OverturePlace
from discovery.sources.base import BBox, Candidate
from discovery.sources.overture import OvertureSource

AREA = BBox(south=-3.14, west=-60.03, north=-3.12, east=-60.01)


def make_place(gers_id, name, lat, lng, categories, confidence=0.9):
    return OverturePlace.objects.create(
        gers_id=gers_id,
        name=name,
        name_normalized=normalize_text(name),
        lat=lat,
        lng=lng,
        categories=categories,
        confidence=confidence,
        release="r1",
    )


@pytest.fixture
def places(db):
    make_place(
        "teatro", "Teatro Amazonas", -3.1300, -60.0230, "|entertainment.culture|"
    )
    make_place("praca", "Praça São Sebastião", -3.1305, -60.0235, "|leisure.park|")
    make_place(
        "pizza",
        "Pizzaria do Largo",
        -3.1290,
        -60.0220,
        "|catering.restaurant.pizza|catering.restaurant|",
    )
    make_place("longe", "Bar Longe", -3.2000, -60.1000, "|catering.bar|")


def test_nearby_orders_by_distance_and_filters_category_prefix(places):
    src = OvertureSource()
    got = src.nearby(-3.1291, -60.0221, radius_m=2000, categories=("catering",))
    assert [c.external_id for c in got] == [
        "pizza"
    ]  # park/teatro excluded, "longe" out of radius

    everything = src.nearby(-3.1291, -60.0221, radius_m=2000)
    assert [c.external_id for c in everything] == ["pizza", "teatro", "praca"]
    assert all(c.external_source == "overture" for c in everything)


def test_search_name_accent_and_case_insensitive(places):
    src = OvertureSource()
    assert [c.external_id for c in src.search_name(AREA, "PRACA")] == ["praca"]
    assert [c.external_id for c in src.search_name(AREA, "teatro amazonas")] == [
        "teatro"
    ]
    assert src.search_name(AREA, "inexistente") == []


def test_search_name_without_text_returns_area(places):
    ids = {c.external_id for c in OvertureSource().search_name(AREA, "")}
    assert ids == {"teatro", "praca", "pizza"}


def test_get_by_id(places):
    src = OvertureSource()
    assert src.get_by_id("teatro").name == "Teatro Amazonas"
    assert src.get_by_id("nope") is None


def _cand(source, ext_id, name, lat, lng):
    return Candidate(
        external_source=source, external_id=ext_id, name=name, lat=lat, lng=lng
    )


def test_merge_cross_source_drops_near_duplicates_keeps_primary():
    primary = [_cand("overture", "teatro", "Teatro Amazonas", -3.1300, -60.0230)]
    secondary = [
        _cand(
            "geoapify", "g-t", "Teatro Amazonas (Manaus)", -3.1301, -60.0231
        ),  # ~15 m
        _cand("geoapify", "g-x", "Bar do Armando", -3.1310, -60.0240),
    ]
    merged = merge_cross_source(primary, secondary)
    assert [c.external_id for c in merged] == ["teatro", "g-x"]


@pytest.mark.django_db
def test_huge_viewport_is_clamped_around_its_center():
    """Zoomed out to all of Brazil: query only ~22 km around the center, never ~1M rows."""
    from discovery.sources.overture import MAX_QUERY_SPAN_DEG

    make_place("centro", "Perto do Centro", -14.25, -52.00, "|catering.bar|")
    make_place("borda", "Longe na Borda", -3.13, -60.02, "|catering.bar|")
    brazil = BBox(
        south=-33.8, west=-74.0, north=5.3, east=-30.0
    )  # center ≈ -14.25, -52

    ids = [c.external_id for c in OvertureSource().search_name(brazil, "")]
    assert ids == ["centro"]
    assert MAX_QUERY_SPAN_DEG == 0.2


@pytest.mark.django_db
def test_name_search_matches_whole_words_only():
    make_place(
        "barbarella", "Sorveteria Barbarella", -3.1300, -60.0230, "|catering.ice_cream|"
    )
    make_place("armando", "Bar do Armando", -3.1301, -60.0231, "|catering.bar|")
    make_place(
        "teatro", "Teatro Amazonas", -3.1302, -60.0232, "|entertainment.culture|"
    )
    src = OvertureSource()
    assert [c.external_id for c in src.search_name(AREA, "bar")] == ["armando"]
    assert [c.external_id for c in src.search_name(AREA, "Teatro Amazonas")] == [
        "teatro"
    ]
    assert src.search_name(AREA, "teat") == []
