import math
from dataclasses import dataclass, field
from statistics import median
from typing import Any

from django.core.cache import cache
from django.db.models import Avg, Count, Q, Sum

from discovery.category_map import normalize_text
from places.models import Place, PlaceStatus, Visit

TASTE_CACHE_TTL_SECONDS = 60 * 60  # 1 hour


def taste_cache_key(user_id: int) -> str:
    return f"disc:taste:v1:{user_id}"


def invalidate_taste_profile(user_id: int) -> None:
    cache.delete(taste_cache_key(user_id))


@dataclass(frozen=True)
class TasteProfile:
    category_weights: dict[str, float] = field(default_factory=dict)
    visited_categories: frozenset[str] = field(default_factory=frozenset)
    top_place_name: str | None = None
    top_place_categories: tuple[str, ...] = field(default_factory=tuple)
    median_visit_price: float | None = None
    has_visits: bool = False

    def to_dict(self) -> dict[str, Any]:
        return {
            "category_weights": dict(self.category_weights),
            "visited_categories": sorted(self.visited_categories),
            "top_place_name": self.top_place_name,
            "top_place_categories": list(self.top_place_categories),
            "median_visit_price": self.median_visit_price,
            "has_visits": self.has_visits,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "TasteProfile":
        return cls(
            category_weights=dict(data.get("category_weights") or {}),
            visited_categories=frozenset(data.get("visited_categories") or ()),
            top_place_name=data.get("top_place_name"),
            top_place_categories=tuple(data.get("top_place_categories") or ()),
            median_visit_price=data.get("median_visit_price"),
            has_visits=bool(data.get("has_visits")),
        )


def compute_taste_profile(user_id: int) -> TasteProfile:
    places = (
        Place.objects.filter(user_id=user_id, deleted_at__isnull=True)
        .prefetch_related("categories")
        .annotate(
            visit_count=Count("visits", filter=Q(visits__deleted_at__isnull=True)),
            avg_rating=Avg(
                "visits__overall_rating",
                filter=Q(visits__deleted_at__isnull=True),
            ),
        )
    )

    category_weights: dict[str, float] = {}
    visited_categories: set[str] = set()
    has_visits = False
    best_place_score = -1.0
    top_place_name: str | None = None
    top_place_categories: tuple[str, ...] = ()

    for place in places:
        cat_names = [normalize_text(c.name) for c in place.categories.all() if c.name]
        v_count = int(place.visit_count or 0)
        is_visited_status = place.status in (
            PlaceStatus.VISITED,
            PlaceStatus.FAVORITE,
        )

        if is_visited_status or v_count > 0:
            has_visits = True
            visited_categories.update(cat_names)

        if place.status == PlaceStatus.WOULD_NOT_RETURN:
            visited_categories.update(cat_names)
            for cat in cat_names:
                category_weights[cat] = category_weights.get(cat, 0.0) - 0.8
            continue

        if not (is_visited_status or v_count > 0):
            continue

        raw_rating = float(place.avg_rating) if place.avg_rating is not None else 6.0
        rating_norm = max(0.0, min(1.0, raw_rating / 10.0))
        weight = rating_norm
        if place.status == PlaceStatus.FAVORITE:
            weight *= 1.5
        if v_count > 1:
            weight += 0.15 * math.log1p(v_count - 1)

        for cat in cat_names:
            category_weights[cat] = category_weights.get(cat, 0.0) + weight

        if cat_names and weight > best_place_score:
            best_place_score = weight
            top_place_name = place.name
            top_place_categories = tuple(cat_names)

    # Compute user's median total price per visit
    visit_totals = (
        Visit.objects.filter(
            place__user_id=user_id,
            place__deleted_at__isnull=True,
            deleted_at__isnull=True,
        )
        .annotate(
            total_price=Sum("items__price", filter=Q(items__deleted_at__isnull=True))
        )
        .values_list("total_price", flat=True)
    )
    prices = [float(p) for p in visit_totals if p is not None and float(p) > 0]
    median_price = float(median(prices)) if prices else None

    return TasteProfile(
        category_weights=category_weights,
        visited_categories=frozenset(visited_categories),
        top_place_name=top_place_name,
        top_place_categories=top_place_categories,
        median_visit_price=median_price,
        has_visits=has_visits,
    )


def get_taste_profile(user_id: int) -> TasteProfile:
    key = taste_cache_key(user_id)
    cached = cache.get(key)
    if cached is not None:
        return TasteProfile.from_dict(cached)

    profile = compute_taste_profile(user_id)
    cache.set(key, profile.to_dict(), timeout=TASTE_CACHE_TTL_SECONDS)
    return profile
