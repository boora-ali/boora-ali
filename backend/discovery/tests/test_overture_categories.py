import pytest

from discovery.category_map import GEOAPIFY_TO_BOORA_CATEGORY
from discovery.overture.categories import (
    OVERTURE_ALLOWLIST,
    category_filter_token,
    decode_categories,
    encode_categories,
    to_geoapify_categories,
)


@pytest.mark.parametrize(
    ("overture_category", "basic", "expected"),
    [
        ("pizza_restaurant", "restaurant", "catering.restaurant.pizza"),
        ("japanese_restaurant", "restaurant", "catering.restaurant.japanese"),
        ("steakhouse", "restaurant", "catering.restaurant.steak_house"),
        ("brazilian_restaurant", "restaurant", "catering.restaurant.brazilian"),
        ("restaurant", "restaurant", "catering.restaurant"),
        ("bakery", "casual_eatery", "commercial.food_and_drink.bakery"),
        ("ice_cream_shop", "casual_eatery", "catering.ice_cream"),
        ("fast_food_restaurant", "fast_food_restaurant", "catering.fast_food"),
        ("pub", "bar", "catering.pub"),
        ("bar", "bar", "catering.bar"),
        ("cafe", "cafe", "catering.cafe"),
        ("coffee_shop", "coffee_shop", "catering.cafe.coffee_shop"),
        ("theatre_venue", "theatre_venue", "entertainment.culture.theatre"),
        ("music_venue", "music_venue", "entertainment.culture"),
        ("movie_theater", "movie_theater", "entertainment.cinema"),
        ("history_museum", "museum", "entertainment.museum"),
        ("park", "park", "leisure.park"),
        ("public_plaza", "public_plaza", "leisure.park"),
        ("monument", "monument", "tourism.sights"),
        ("beach", "beach", "beach"),
        ("shopping_mall", "shopping_mall", "commercial.shopping_mall"),
        ("library", "library", "education.library"),
        ("dance_club", "dance_club", "adult.nightclub"),
    ],
)
def test_to_geoapify_categories(overture_category, basic, expected):
    assert expected in to_geoapify_categories(overture_category, basic)


def test_unknown_category_maps_to_nothing():
    assert to_geoapify_categories("dental_clinic", "dental_clinic") == ()
    assert to_geoapify_categories(None, None) == ()


def test_encode_decode_roundtrip_and_prefix_token():
    encoded = encode_categories(("catering.restaurant.pizza", "heritage"))
    assert encoded == "|catering.restaurant.pizza|heritage|"
    assert decode_categories(encoded) == ("catering.restaurant.pizza", "heritage")
    assert decode_categories("") == ()
    assert category_filter_token("catering") in encoded
    assert category_filter_token("leisure") not in encoded


def test_allowlist_excludes_non_discovery():
    for junk in (
        "dental_clinic",
        "attorney_or_law_firm",
        "automotive_service",
        "personal_or_beauty_service",
        "food_and_beverage_store",
    ):
        assert junk not in OVERTURE_ALLOWLIST


def test_every_allowlisted_basic_maps_to_something():
    for basic in OVERTURE_ALLOWLIST:
        assert to_geoapify_categories(None, basic), basic


def test_specific_mappings_resolve_to_boora_categories():
    # Mapped values that have a Boora category must use the exact Geoapify key.
    for cats in (
        to_geoapify_categories("pizza_restaurant", "restaurant"),
        to_geoapify_categories("history_museum", "museum"),
        to_geoapify_categories("theatre_venue", "theatre_venue"),
    ):
        assert any(c in GEOAPIFY_TO_BOORA_CATEGORY for c in cats)


@pytest.mark.parametrize(
    "overture_category", ["ice_cream_shop", "bakery", "chocolatier", "dessert_shop"]
)
def test_specific_override_does_not_inherit_generic_fast_food(overture_category):
    # A sorveteria/padaria must not show up when searching "lanchonete".
    cats = to_geoapify_categories(overture_category, "casual_eatery")
    assert "catering.fast_food" not in cats


def test_historic_site_excluded_mostly_condos_in_real_data():
    # Release 2026-11-18.0, Manaus: even at confidence >= 0.9 'historic_site' is
    # dominated by condominiums/residences (Meta labels), so it is not discovery.
    assert "historic_site" not in OVERTURE_ALLOWLIST
    assert to_geoapify_categories("historic_site", "historic_site") == ()
