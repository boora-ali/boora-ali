from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from discovery.sources.base import Candidate

DEFAULT_DISCOVERY_CATEGORIES: tuple[str, ...] = (
    "catering",
    "commercial.food_and_drink.butcher",
    "commercial.food_and_drink.bakery",
)

MEAT_GEOAPIFY_CATEGORIES: frozenset[str] = frozenset(
    {
        "catering.restaurant.steak_house",
        "catering.restaurant.barbecue",
        "commercial.food_and_drink.butcher",
    }
)

MEAT_CUISINES: frozenset[str] = frozenset(
    {
        "steak_house",
        "barbecue",
        "bbq",
        "churrasco",
        "grill",
        "meat",
    }
)

# Geoapify category -> Boora Ali canonical category name
GEOAPIFY_TO_BOORA_CATEGORY: dict[str, str] = {
    "catering.restaurant.steak_house": "Churrascaria",
    "catering.restaurant.barbecue": "Churrascaria",
    "commercial.food_and_drink.butcher": "Açougue",
    "catering.restaurant.pizza": "Pizzaria",
    "catering.fast_food.pizza": "Pizzaria",
    "catering.restaurant.burger": "Hamburgueria",
    "catering.fast_food.burger": "Hamburgueria",
    "catering.restaurant.sushi": "Japonesa",
    "catering.restaurant.japanese": "Japonesa",
    "catering.restaurant.italian": "Italiana",
    "catering.restaurant.brazilian": "Brasileira",
    "catering.restaurant.regional": "Regional",
    "catering.restaurant.seafood": "Frutos do Mar",
    "catering.restaurant.mexican": "Mexicana",
    "catering.restaurant.chinese": "Chinesa",
    "catering.restaurant.arab": "Árabe",
    "catering.cafe": "Cafeteria",
    "catering.cafe.coffee_shop": "Cafeteria",
    "catering.cafe.coffee": "Cafeteria",
    "catering.cafe.dessert": "Doceria",
    "catering.ice_cream": "Sorveteria",
    "catering.bar": "Bar",
    "catering.pub": "Bar",
    "catering.biergarten": "Bar",
    "catering.taproom": "Bar",
    "catering.fast_food": "Lanchonete",
    "commercial.food_and_drink.bakery": "Padaria",
    "catering.restaurant": "Restaurante",
}

CUISINE_TO_BOORA_CATEGORY: dict[str, str] = {
    "steak_house": "Churrascaria",
    "barbecue": "Churrascaria",
    "bbq": "Churrascaria",
    "churrasco": "Churrascaria",
    "pizza": "Pizzaria",
    "burger": "Hamburgueria",
    "sushi": "Japonesa",
    "japanese": "Japonesa",
    "italian": "Italiana",
    "brazilian": "Brasileira",
    "regional": "Regional",
    "seafood": "Frutos do Mar",
    "mexican": "Mexicana",
    "chinese": "Chinesa",
    "arab": "Árabe",
    "lebanese": "Árabe",
    "coffee_shop": "Cafeteria",
    "coffee": "Cafeteria",
    "ice_cream": "Sorveteria",
    "bakery": "Padaria",
    "acai": "Açaí",
}

# Canonical cuisine label slug -> Geoapify categories
CUISINE_LABEL_CATEGORIES: dict[str, tuple[str, ...]] = {
    "meat": (
        "catering.restaurant.steak_house",
        "catering.restaurant.barbecue",
        "commercial.food_and_drink.butcher",
    ),
    "pizza": ("catering.restaurant.pizza", "catering.fast_food.pizza"),
    "burger": ("catering.restaurant.burger", "catering.fast_food.burger"),
    "japanese": ("catering.restaurant.japanese", "catering.restaurant.sushi"),
    "italian": ("catering.restaurant.italian",),
    "brazilian": ("catering.restaurant.brazilian", "catering.restaurant.regional"),
    "seafood": ("catering.restaurant.seafood",),
    "mexican": ("catering.restaurant.mexican",),
    "chinese": ("catering.restaurant.chinese",),
    "arab": ("catering.restaurant.arab",),
    "cafe": ("catering.cafe", "catering.cafe.coffee_shop"),
    "bar": ("catering.bar", "catering.pub"),
    "bakery": ("commercial.food_and_drink.bakery",),
    "ice_cream": ("catering.ice_cream", "catering.cafe.dessert"),
    "fast_food": ("catering.fast_food",),
}


@dataclass(frozen=True)
class SearchTermResolution:
    kind: str  # "category" | "diet" | "name"
    categories: tuple[str, ...] = ()
    conditions: tuple[str, ...] = ()
    cuisine: str | None = None
    diet: str | None = None


def normalize_text(text: str) -> str:
    """Lowercase, strip accents, and collapse whitespace."""
    nfkd = unicodedata.normalize("NFKD", text or "")
    stripped = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return " ".join(stripped.lower().strip().split())


# Normalized pt-BR and English terms -> SearchTermResolution
_TERM_DICTIONARY: dict[str, SearchTermResolution] = {}


def _register_category_terms(
    terms: tuple[str, ...],
    categories: tuple[str, ...],
    cuisine: str | None = None,
) -> None:
    res = SearchTermResolution(
        kind="category",
        categories=categories,
        cuisine=cuisine,
    )
    for term in terms:
        _TERM_DICTIONARY[normalize_text(term)] = res


def _register_diet_terms(
    terms: tuple[str, ...],
    conditions: tuple[str, ...],
    diet: str,
) -> None:
    res = SearchTermResolution(
        kind="diet",
        categories=DEFAULT_DISCOVERY_CATEGORIES,
        conditions=conditions,
        diet=diet,
    )
    for term in terms:
        _TERM_DICTIONARY[normalize_text(term)] = res


_register_category_terms(
    (
        "churrasco",
        "churrascaria",
        "picanha",
        "carne",
        "carnes",
        "espetinho",
        "espeto",
        "steakhouse",
        "steak",
        "bbq",
        "barbecue",
        "grill",
        "acougue",
        "butcher",
        "meat",
    ),
    CUISINE_LABEL_CATEGORIES["meat"],
    cuisine="meat",
)
_register_category_terms(
    ("pizza", "pizzaria", "pizzas", "pizzeria"),
    CUISINE_LABEL_CATEGORIES["pizza"],
    cuisine="pizza",
)
_register_category_terms(
    ("hamburguer", "hamburgueria", "burger", "burgers", "smash", "x-salada"),
    CUISINE_LABEL_CATEGORIES["burger"],
    cuisine="burger",
)
_register_category_terms(
    ("sushi", "japones", "japonesa", "temaki", "ramen", "japanese", "sashimi"),
    CUISINE_LABEL_CATEGORIES["japanese"],
    cuisine="japanese",
)
_register_category_terms(
    ("italiano", "italiana", "massa", "massas", "pasta", "italian", "trattoria"),
    CUISINE_LABEL_CATEGORIES["italian"],
    cuisine="italian",
)
_register_category_terms(
    ("brasileira", "brasileiro", "regional", "comidinha", "brazilian", "tambaqui"),
    CUISINE_LABEL_CATEGORIES["brazilian"],
    cuisine="brazilian",
)
_register_category_terms(
    ("peixe", "peixaria", "frutos do mar", "seafood", "camarao", "mariscos"),
    CUISINE_LABEL_CATEGORIES["seafood"],
    cuisine="seafood",
)
_register_category_terms(
    ("mexicano", "mexicana", "tacos", "burrito", "mexican"),
    CUISINE_LABEL_CATEGORIES["mexican"],
    cuisine="mexican",
)
_register_category_terms(
    ("chines", "chinesa", "yakisoba", "chinese"),
    CUISINE_LABEL_CATEGORIES["chinese"],
    cuisine="chinese",
)
_register_category_terms(
    ("arabe", "esfiha", "kibe", "shawarma", "arab", "lebanese"),
    CUISINE_LABEL_CATEGORIES["arab"],
    cuisine="arab",
)
_register_category_terms(
    ("cafe", "cafeteria", "coffee", "coffee shop", "espresso"),
    CUISINE_LABEL_CATEGORIES["cafe"],
    cuisine="cafe",
)
_register_category_terms(
    ("bar", "boteco", "buteco", "pub", "cervejaria", "chopp", "drinks"),
    CUISINE_LABEL_CATEGORIES["bar"],
    cuisine="bar",
)
_register_category_terms(
    ("padaria", "panificadora", "bakery", "pao", "confeitaria"),
    CUISINE_LABEL_CATEGORIES["bakery"],
    cuisine="bakery",
)
_register_category_terms(
    (
        "sorvete",
        "sorveteria",
        "gelato",
        "gelateria",
        "doceria",
        "sobremesa",
        "ice cream",
    ),
    CUISINE_LABEL_CATEGORIES["ice_cream"],
    cuisine="ice_cream",
)
_register_category_terms(
    ("lanche", "lanchonete", "fast food", "salgado", "sanduiche"),
    CUISINE_LABEL_CATEGORIES["fast_food"],
    cuisine="fast_food",
)
_register_diet_terms(
    ("vegano", "vegana", "vegan", "plant based", "plant-based"),
    ("vegan",),
    diet="vegan",
)
_register_diet_terms(
    ("vegetariano", "vegetariana", "vegetarian", "veggie"),
    ("vegetarian",),
    diet="vegetarian",
)


def resolve_search_term(term: str) -> SearchTermResolution:
    normalized = normalize_text(term)
    if normalized in _TERM_DICTIONARY:
        return _TERM_DICTIONARY[normalized]
    return SearchTermResolution(kind="name")


def map_candidate_to_boora_categories(candidate: Candidate) -> list[str]:
    """Map a Candidate's Geoapify categories and cuisines to Boora Ali category names."""
    mapped: list[str] = []
    seen: set[str] = set()

    def _add(name: str) -> None:
        if name not in seen:
            seen.add(name)
            mapped.append(name)

    # Prefer more specific Geoapify categories first (longer dotted paths first)
    sorted_cats = sorted(candidate.categories, key=len, reverse=True)
    for cat in sorted_cats:
        boora_name = GEOAPIFY_TO_BOORA_CATEGORY.get(cat)
        if boora_name:
            _add(boora_name)

    for cuisine in candidate.cuisine:
        boora_name = CUISINE_TO_BOORA_CATEGORY.get(cuisine.lower().strip())
        if boora_name:
            _add(boora_name)

    # Drop generic "Restaurante" if we already have a more specific category
    if len(mapped) > 1 and "Restaurante" in mapped:
        mapped = [m for m in mapped if m != "Restaurante"]

    return mapped


def is_meat_candidate(candidate: Candidate) -> bool:
    if any(cat in MEAT_GEOAPIFY_CATEGORIES for cat in candidate.categories):
        return True
    if any(c.lower().strip() in MEAT_CUISINES for c in candidate.cuisine):
        return True
    return False


def candidate_matches_cuisine(candidate: Candidate, cuisine_slug: str) -> bool:
    slug = normalize_text(cuisine_slug)
    if slug == "meat":
        return is_meat_candidate(candidate)
    target_cats = set(CUISINE_LABEL_CATEGORIES.get(slug, ()))
    if target_cats and any(cat in target_cats for cat in candidate.categories):
        return True
    if any(normalize_text(c) == slug for c in candidate.cuisine):
        return True
    # Also match against mapped Boora category name
    boora_cats = {
        normalize_text(c) for c in map_candidate_to_boora_categories(candidate)
    }
    return slug in boora_cats


def is_vegan_or_vegetarian(candidate: Candidate) -> bool:
    return bool(candidate.diet.get("vegan") or candidate.diet.get("vegetarian"))
