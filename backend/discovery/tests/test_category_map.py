import pytest

from discovery.category_map import (
    is_meat_candidate,
    is_vegan_or_vegetarian,
    map_candidate_to_boora_categories,
    resolve_search_term,
)
from discovery.sources.base import Candidate


@pytest.mark.parametrize(
    ("term", "expected_kind", "expected_cat_subset", "expected_conditions"),
    [
        (
            "churrasco",
            "category",
            {
                "catering.restaurant.steak_house",
                "catering.restaurant.barbecue",
                "commercial.food_and_drink.butcher",
            },
            (),
        ),
        (
            "Açougue",
            "category",
            {"commercial.food_and_drink.butcher"},
            (),
        ),
        (
            "vegano",
            "diet",
            set(),
            ("vegan",),
        ),
        (
            "Vegetariana",
            "diet",
            set(),
            ("vegetarian",),
        ),
        (
            "pizza",
            "category",
            {"catering.restaurant.pizza", "catering.fast_food.pizza"},
            (),
        ),
        (
            "forno bom",
            "name",
            set(),
            (),
        ),
    ],
)
def test_resolve_search_term_table(
    term, expected_kind, expected_cat_subset, expected_conditions
):
    res = resolve_search_term(term)
    assert res.kind == expected_kind
    assert expected_cat_subset.issubset(set(res.categories))
    assert res.conditions == expected_conditions


def test_meat_and_boora_category_mapping():
    steak = Candidate(
        external_source="geoapify",
        external_id="1",
        name="Boi na Brasa",
        lat=-3.1,
        lng=-60.0,
        categories=("catering.restaurant", "catering.restaurant.steak_house"),
        cuisine=("steak_house",),
    )
    assert is_meat_candidate(steak)
    assert map_candidate_to_boora_categories(steak) == ["Churrascaria"]

    veg = Candidate(
        external_source="geoapify",
        external_id="2",
        name="Verde Vida",
        lat=-3.1,
        lng=-60.0,
        categories=("catering.restaurant",),
        diet={"vegan": True, "vegetarian": True},
    )
    assert not is_meat_candidate(veg)
    assert is_vegan_or_vegetarian(veg)
    assert map_candidate_to_boora_categories(veg) == ["Restaurante"]


@pytest.mark.parametrize(
    ("term", "expected_cat"),
    [
        ("museu", "entertainment.museum"),
        ("Teatro", "entertainment.culture.theatre"),
        ("cinema", "entertainment.cinema"),
        ("praça", "leisure.park"),
        ("ponto turístico", "tourism.sights"),
        ("shopping", "commercial.shopping_mall"),
        ("lanchonete", "catering.fast_food"),
    ],
)
def test_resolve_non_food_and_snack_terms(term, expected_cat):
    res = resolve_search_term(term)
    assert res.kind == "category"
    assert expected_cat in res.categories


def test_specific_place_name_falls_back_to_name_search():
    assert resolve_search_term("teatro amazonas").kind == "name"


def test_default_categories_cover_food_and_experiences():
    from discovery.category_map import DEFAULT_DISCOVERY_CATEGORIES

    for cat in ("catering", "entertainment", "leisure.park", "tourism.sights"):
        assert cat in DEFAULT_DISCOVERY_CATEGORIES


def test_diet_terms_stay_restricted_to_food():
    from discovery.category_map import FOOD_DISCOVERY_CATEGORIES

    assert resolve_search_term("vegano").categories == FOOD_DISCOVERY_CATEGORIES


def test_maps_theatre_candidate_to_boora_categories():
    cand = Candidate(
        external_source="geoapify",
        external_id="t-1",
        name="Teatro Amazonas",
        lat=-3.13,
        lng=-60.023,
        categories=("entertainment.culture.theatre", "tourism.sights"),
    )
    assert map_candidate_to_boora_categories(cand) == ["Teatro", "Ponto Turístico"]
