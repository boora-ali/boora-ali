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
