import hashlib
from dataclasses import dataclass

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone

from discovery.category_map import DEFAULT_DISCOVERY_CATEGORIES, normalize_text
from discovery.geohash import encode_geohash
from discovery.sources.base import (
    BBox,
    Candidate,
    PlaceSource,
    PlaceSourceError,
)

DISCOVERY_CACHE_TTL_SECONDS = 6 * 60 * 60  # 6 hours
BUDGET_TTL_SECONDS = 48 * 60 * 60


class BudgetExhaustedError(Exception):
    """Raised when the daily external provider credit budget is reached."""


@dataclass(frozen=True)
class FetchResult:
    status: str  # "ok" | "resting" | "unavailable"
    candidates: list[Candidate]
    from_cache: bool = False


def _hash_parts(*parts: str) -> str:
    joined = "|".join(parts)
    return hashlib.sha256(joined.encode("utf-8")).hexdigest()[:12]


def area_cache_key(
    lat: float,
    lng: float,
    categories: tuple[str, ...] = (),
    conditions: tuple[str, ...] = (),
) -> str:
    coarse_lat = round(float(lat), 3)
    coarse_lng = round(float(lng), 3)
    cell = encode_geohash(coarse_lat, coarse_lng, precision=6)
    cats = ",".join(sorted(categories or DEFAULT_DISCOVERY_CATEGORIES))
    conds = ",".join(sorted(conditions))
    cat_hash = _hash_parts(cats, conds)
    return f"disc:v1:{cell}:{cat_hash}"


def search_cache_key(
    bbox: BBox,
    query: str,
    categories: tuple[str, ...] = (),
    conditions: tuple[str, ...] = (),
) -> str:
    coarse = bbox.rounded(3)
    bbox_str = (
        f"{coarse.south:.3f},{coarse.west:.3f},{coarse.north:.3f},{coarse.east:.3f}"
    )
    norm_q = normalize_text(query)
    cats = ",".join(sorted(categories or DEFAULT_DISCOVERY_CATEGORIES))
    conds = ",".join(sorted(conditions))
    q_hash = _hash_parts(norm_q, cats, conds)
    return f"disc:s:v1:{bbox_str}:{q_hash}"


def candidate_cache_key(external_source: str, external_id: str) -> str:
    return f"disc:cand:v1:{external_source}:{external_id}"


def daily_budget_key() -> str:
    today = timezone.now().date().isoformat()
    return f"disc:budget:{today}"


def consume_budget(credits: int = 1) -> int:
    """Increment the daily provider call counter or raise BudgetExhaustedError."""
    budget_limit = int(getattr(settings, "DISCOVERY_DAILY_CREDIT_BUDGET", 2500))
    key = daily_budget_key()

    current = cache.get(key)
    if current is not None and int(current) >= budget_limit:
        raise BudgetExhaustedError("Daily discovery credit budget exhausted")

    cache.add(key, 0, timeout=BUDGET_TTL_SECONDS)
    try:
        new_value = cache.incr(key, delta=credits)
    except ValueError:
        # Fallback for DummyCache or evicted key
        new_value = (int(current) if current is not None else 0) + credits
        cache.set(key, new_value, timeout=BUDGET_TTL_SECONDS)

    if new_value > budget_limit:
        raise BudgetExhaustedError("Daily discovery credit budget exhausted")
    return int(new_value)


def cache_candidates_by_id(candidates: list[Candidate]) -> None:
    for cand in candidates:
        cache.set(
            candidate_cache_key(cand.external_source, cand.external_id),
            cand.to_dict(),
            timeout=DISCOVERY_CACHE_TTL_SECONDS,
        )


def get_cached_candidate(external_source: str, external_id: str) -> Candidate | None:
    raw = cache.get(candidate_cache_key(external_source, external_id))
    if not raw:
        return None
    return Candidate.from_dict(raw)


def fetch_nearby_cached(
    source: PlaceSource,
    lat: float,
    lng: float,
    radius_m: int = 2000,
    categories: tuple[str, ...] = (),
    conditions: tuple[str, ...] = (),
) -> FetchResult:
    key = area_cache_key(lat, lng, categories=categories, conditions=conditions)
    cached = cache.get(key)
    if cached is not None:
        return FetchResult(
            status="ok",
            candidates=[Candidate.from_dict(item) for item in cached],
            from_cache=True,
        )

    try:
        consume_budget(1)
    except BudgetExhaustedError:
        return FetchResult(status="resting", candidates=[])

    try:
        candidates = source.nearby(
            lat=round(float(lat), 3),
            lng=round(float(lng), 3),
            radius_m=radius_m,
            categories=categories,
            conditions=conditions,
        )
    except PlaceSourceError:
        return FetchResult(status="unavailable", candidates=[])

    cache.set(
        key,
        [c.to_dict() for c in candidates],
        timeout=DISCOVERY_CACHE_TTL_SECONDS,
    )
    cache_candidates_by_id(candidates)
    return FetchResult(status="ok", candidates=candidates, from_cache=False)


def fetch_search_cached(
    source: PlaceSource,
    bbox: BBox,
    text: str,
    categories: tuple[str, ...] = (),
    conditions: tuple[str, ...] = (),
) -> FetchResult:
    coarse_bbox = bbox.rounded(3)
    key = search_cache_key(
        coarse_bbox,
        query=text,
        categories=categories,
        conditions=conditions,
    )
    cached = cache.get(key)
    if cached is not None:
        return FetchResult(
            status="ok",
            candidates=[Candidate.from_dict(item) for item in cached],
            from_cache=True,
        )

    try:
        consume_budget(1)
    except BudgetExhaustedError:
        return FetchResult(status="resting", candidates=[])

    try:
        candidates = source.search_name(
            bbox=coarse_bbox,
            text=text,
            categories=categories,
            conditions=conditions,
        )
    except PlaceSourceError:
        return FetchResult(status="unavailable", candidates=[])

    cache.set(
        key,
        [c.to_dict() for c in candidates],
        timeout=DISCOVERY_CACHE_TTL_SECONDS,
    )
    cache_candidates_by_id(candidates)
    return FetchResult(status="ok", candidates=candidates, from_cache=False)
