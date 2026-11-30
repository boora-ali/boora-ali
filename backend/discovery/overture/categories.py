"""Overture places → discovery categories.

Overture rows are stored with categories in the Geoapify vocabulary so the
existing ranking, bundles and Boora category mapping work unchanged.
"""

from __future__ import annotations

# basic_category values worth showing in discovery (measured on release
# 2026-11-18.0, Brazil, confidence >= 0.5). Everything else is noise for
# discovery (clinics, services, stores, offices...).
_FOOD = {
    "restaurant": ("catering.restaurant",),
    "casual_eatery": ("catering.fast_food",),
    "fast_food_restaurant": ("catering.fast_food",),
    "food_truck_stand": ("catering.fast_food",),
    "food_court": ("catering.food_court",),
    "food_and_drink": ("catering",),
    "bar": ("catering.bar",),
    "brewery": ("catering.taproom",),
    "winery": ("catering.bar",),
    "alcoholic_beverage_venue": ("catering.biergarten",),
    "cafe": ("catering.cafe",),
    "coffee_shop": ("catering.cafe.coffee_shop",),
    "smoothie_juice_bar": ("catering.cafe",),
    "non_alcoholic_beverage_venue": ("catering.cafe",),
}
_CULTURE = {
    "music_venue": ("entertainment.culture",),
    "theatre_venue": ("entertainment.culture.theatre",),
    "performing_arts_venue": ("entertainment.culture.theatre",),
    "movie_theater": ("entertainment.cinema",),
    "museum": ("entertainment.museum",),
    "art_gallery": ("entertainment.culture.gallery",),
    "arts_and_entertainment": ("entertainment",),
    "event_venue": ("entertainment",),
    "comedy_club": ("entertainment",),
    "science_attraction": ("entertainment.planetarium",),
    "library": ("education.library",),
    "historic_site": ("heritage", "tourism.sights"),
    "monument": ("tourism.sights.memorial", "tourism.sights"),
    "religious_landmark": ("tourism.sights.place_of_worship", "tourism.sights"),
    "street_art": ("tourism.attraction.artwork", "tourism.attraction"),
    "dance_club": ("adult.nightclub",),
    "nightlife_venue": ("adult.nightclub",),
}
_LEISURE = {
    "park": ("leisure.park",),
    "public_plaza": ("leisure.park",),
    "skate_park": ("leisure.park",),
    "garden": ("leisure.park.garden", "leisure.park"),
    "national_park": ("leisure.park.nature_reserve", "leisure.park"),
    "nature_reserve": ("leisure.park.nature_reserve", "leisure.park"),
    "beach": ("beach",),
    "lake": ("tourism.attraction",),
    "waterfall": ("tourism.attraction",),
    "land_feature": ("tourism.attraction",),
    "recreational_trail_or_path": ("tourism.attraction",),
    "public_fountain": ("tourism.attraction.fountain", "tourism.attraction"),
    "amusement_park": ("entertainment.theme_park",),
    "amusement_attraction": ("entertainment",),
    "zoo": ("entertainment.zoo",),
    "animal_attraction": ("entertainment.zoo",),
    "aquarium": ("entertainment.aquarium",),
    "stadium_arena": ("entertainment",),
    "shopping_mall": ("commercial.shopping_mall",),
    "market": ("commercial.marketplace",),
    "farmers_market": ("commercial.marketplace",),
}
_BY_BASIC: dict[str, tuple[str, ...]] = {**_FOOD, **_CULTURE, **_LEISURE}

# taxonomy.primary overrides (more specific than basic_category).
_BY_OVERTURE_CATEGORY: dict[str, tuple[str, ...]] = {
    "pizza_restaurant": ("catering.restaurant.pizza",),
    "burger_restaurant": ("catering.restaurant.burger",),
    "brazilian_restaurant": ("catering.restaurant.brazilian",),
    "barbecue_restaurant": ("catering.restaurant.barbecue",),
    "steakhouse": ("catering.restaurant.steak_house",),
    "japanese_restaurant": ("catering.restaurant.japanese",),
    "sushi_restaurant": ("catering.restaurant.sushi",),
    "italian_restaurant": ("catering.restaurant.italian",),
    "seafood_restaurant": ("catering.restaurant.seafood",),
    "mexican_restaurant": ("catering.restaurant.mexican",),
    "chinese_restaurant": ("catering.restaurant.chinese",),
    "middle_eastern_restaurant": ("catering.restaurant.arab",),
    "lebanese_restaurant": ("catering.restaurant.arab",),
    "arabian_restaurant": ("catering.restaurant.arab",),
    "diner": ("catering.restaurant",),
    "bakery": ("commercial.food_and_drink.bakery",),
    "ice_cream_shop": ("catering.ice_cream",),
    "dessert_shop": ("catering.cafe.dessert",),
    "chocolatier": ("catering.cafe.dessert",),
    "candy_store": ("catering.cafe.dessert",),
    "pub": ("catering.pub",),
    "water_park": ("entertainment.water_park",),
}

OVERTURE_ALLOWLIST: frozenset[str] = frozenset(_BY_BASIC)


def to_geoapify_categories(
    overture_category: str | None, basic_category: str | None
) -> tuple[str, ...]:
    """Map an Overture place to Geoapify-style categories (most specific first)."""
    if basic_category not in _BY_BASIC:
        return ()
    # A specific override replaces the generic group mapping: parents are already
    # matched by prefix (catering.restaurant.pizza matches "catering.restaurant"),
    # and the group default can be wrong (ice cream is not fast food).
    return (
        _BY_OVERTURE_CATEGORY.get(overture_category or "") or _BY_BASIC[basic_category]
    )


def encode_categories(cats: tuple[str, ...]) -> str:
    return f"|{'|'.join(cats)}|" if cats else ""


def decode_categories(value: str) -> tuple[str, ...]:
    return tuple(c for c in (value or "").split("|") if c)


def category_filter_token(cat: str) -> str:
    """Substring that matches `cat` and any of its sub-categories in an encoded value."""
    return f"|{cat}"
