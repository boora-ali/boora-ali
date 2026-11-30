import math
from datetime import datetime
from decimal import Decimal
from typing import Any

from django.conf import settings
from django.db import IntegrityError
from django.db.models import Q

from core.exceptions import NoRecordFoundException
from discovery.bundles import ScoredCandidate, apply_label_filters, build_bundles
from discovery.cache import (
    BudgetExhaustedError,
    FetchResult,
    consume_budget,
    fetch_nearby_cached,
    fetch_search_cached,
    get_cached_candidate,
)
from discovery.category_map import (
    DISCOVERY_CATEGORY_GROUPS,
    is_vegan_or_vegetarian,
    map_candidate_to_boora_categories,
    resolve_search_term,
)
from discovery.dedupe import find_already_in_diary, merge_cross_source
from discovery.embedding.client import embed_query
from discovery.opening_hours import is_open_now
from discovery.ranking import (
    ScoringContext,
    get_community_signals,
    get_social_signals,
    has_follow_support,
    haversine_m,
    score,
)
from discovery.sources.base import BBox, Candidate, PlaceSource, PlaceSourceError
from discovery.sources.geoapify import GeoapifySource
from discovery.sources.overture import OvertureSource
from discovery.taste import get_taste_profile
from places.models import Category, CoordsStatus, Place, PlaceCategory, PlaceStatus

DEFAULT_DISCOVERY_RADIUS_M = 2000
# Geoapify fallback for area discovery: Overture found fewer than this many
# places in an area at least this big (tiny zoomed-in viewports never fall back).
FALLBACK_MIN_RESULTS = 10
FALLBACK_MIN_AREA_KM2 = 1.0
# Overture is local and cheap: area discovery returns up to this many places
# (map pins + list) instead of a single provider page.
AREA_PAGE_SIZE = 200


def get_place_source() -> PlaceSource:
    """Fallback provider (Geoapify): cached and budgeted."""
    return GeoapifySource()


def get_local_source() -> OvertureSource:
    """Primary provider: local Overture table, no API and no budget."""
    return OvertureSource()


def _bbox_area_km2(bbox: BBox) -> float:
    height = haversine_m(bbox.south, bbox.west, bbox.north, bbox.west)
    mid_lat = (bbox.south + bbox.north) / 2.0
    width = haversine_m(mid_lat, bbox.west, mid_lat, bbox.east)
    return (height * width) / 1_000_000.0


def _needs_fallback(local_count: int, area_km2: float) -> bool:
    return local_count < FALLBACK_MIN_RESULTS and area_km2 >= FALLBACK_MIN_AREA_KM2


def _semantic_hits(bbox: BBox, term: str, resolution) -> list[Candidate]:
    if resolution.kind == "diet" or not getattr(
        settings, "DISCOVERY_SEMANTIC_ENABLED", False
    ):
        return []
    vector = embed_query(term)
    if not vector:
        return []
    return get_local_source().semantic_search(
        bbox,
        vector,
        limit=settings.DISCOVERY_SEMANTIC_LIMIT,
        min_similarity=settings.DISCOVERY_SEMANTIC_MIN_SIMILARITY,
    )


def _search_local(bbox: BBox, term: str, resolution) -> list[Candidate]:
    local = get_local_source()
    if resolution.kind == "diet":
        return []  # Overture has no diet data; Geoapify conditions handle it.
    if resolution.kind == "category":
        return merge_cross_source(
            local.search_name(bbox, "", categories=resolution.categories),
            local.search_name(bbox, term),
        )
    return local.search_name(bbox, term)


def merge_fetches(fetches: list[FetchResult]) -> FetchResult:
    """Union several provider fetches, deduped by external id.

    Succeeds if at least one fetch succeeded; otherwise returns the first failure.
    """
    ok = [f for f in fetches if f.status == "ok"]
    if not ok:
        return fetches[0]
    seen: set[tuple[str, str]] = set()
    merged: list[Candidate] = []
    for fetch in ok:
        for cand in fetch.candidates:
            key = (cand.external_source, cand.external_id)
            if key not in seen:
                seen.add(key)
                merged.append(cand)
    return FetchResult(
        status="ok",
        candidates=merged,
        from_cache=all(f.from_cache for f in ok),
    )


def serialize_scored_candidate(sc: ScoredCandidate) -> dict[str, Any]:
    cand = sc.candidate
    community_rating = sc.community.avg_rating if sc.community is not None else None
    community_rater_count = sc.community.rater_count if sc.community is not None else 0
    friends_count = (
        sc.social.friends_count
        if (sc.social is not None and has_follow_support())
        else 0
    )
    return {
        "external_source": cand.external_source,
        "external_id": cand.external_id,
        "name": cand.name,
        "lat": cand.lat,
        "lng": cand.lng,
        "address": cand.address,
        "categories": list(sc.mapped_categories),
        "raw_categories": list(cand.categories),
        "cuisine": list(cand.cuisine),
        "diet": dict(cand.diet),
        "opening_hours": cand.opening_hours,
        "is_open": sc.is_open,
        "score": sc.score,
        "distance_m": sc.distance_m,
        "in_diary": sc.in_diary,
        "diary_place_public_id": sc.diary_place_public_id,
        "community_rating": community_rating,
        "community_rater_count": community_rater_count,
        "friends_count": friends_count,
    }


def score_candidates(
    user_id: int,
    candidates: list[Candidate],
    origin_lat: float,
    origin_lng: float,
    radius_m: float = DEFAULT_DISCOVERY_RADIUS_M,
    now: datetime | None = None,
) -> list[ScoredCandidate]:
    if not candidates:
        return []

    profile = get_taste_profile(user_id)
    ext_keys = [(c.external_source, c.external_id) for c in candidates]
    community_map = get_community_signals(ext_keys)
    social_map = get_social_signals(user_id, ext_keys)
    in_diary_map = find_already_in_diary(user_id, candidates)

    scored: list[ScoredCandidate] = []
    for cand in candidates:
        key = (cand.external_source, cand.external_id)
        comm = community_map.get(key)
        soc = social_map.get(key)
        ctx = ScoringContext(
            origin_lat=origin_lat,
            origin_lng=origin_lng,
            radius_m=radius_m,
            community=comm,
            social=soc,
        )
        val = score(cand, profile, ctx)
        dist = int(round(haversine_m(origin_lat, origin_lng, cand.lat, cand.lng)))
        diary_pid = in_diary_map.get(key)
        scored.append(
            ScoredCandidate(
                candidate=cand,
                score=val,
                distance_m=dist,
                in_diary=diary_pid is not None,
                diary_place_public_id=diary_pid,
                is_open=is_open_now(cand.opening_hours, now=now),
                mapped_categories=tuple(map_candidate_to_boora_categories(cand)),
                community=comm,
                social=soc,
            )
        )

    scored.sort(key=lambda s: s.score, reverse=True)
    return scored


def discover_places(
    user_id: int,
    lat: float | None = None,
    lng: float | None = None,
    bbox: BBox | None = None,
    labels: list[str] | None = None,
    source: PlaceSource | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    src = source or get_place_source()
    local = get_local_source()
    active_labels = labels or []

    if bbox is not None:
        coarse_bbox = bbox.rounded(3)
        center_lat = round((coarse_bbox.south + coarse_bbox.north) / 2.0, 3)
        center_lng = round((coarse_bbox.west + coarse_bbox.east) / 2.0, 3)
        radius_m = max(
            500.0,
            haversine_m(center_lat, center_lng, coarse_bbox.north, coarse_bbox.east),
        )
        area_km2 = _bbox_area_km2(coarse_bbox)
        local_candidates = local.search_name(coarse_bbox, "", limit=AREA_PAGE_SIZE)

        def fetch_fallback() -> FetchResult:
            fetch = merge_fetches(
                [
                    fetch_search_cached(src, coarse_bbox, text="", categories=group)
                    for group in DISCOVERY_CATEGORY_GROUPS
                ]
            )
            fetch.candidates[:] = [
                c for c in fetch.candidates if coarse_bbox.contains(c.lat, c.lng)
            ]
            return fetch

    else:
        assert lat is not None and lng is not None
        center_lat = round(float(lat), 3)
        center_lng = round(float(lng), 3)
        radius_m = float(DEFAULT_DISCOVERY_RADIUS_M)
        area_km2 = math.pi * (radius_m / 1000.0) ** 2
        local_candidates = local.nearby(
            center_lat,
            center_lng,
            radius_m=DEFAULT_DISCOVERY_RADIUS_M,
            limit=AREA_PAGE_SIZE,
        )

        def fetch_fallback() -> FetchResult:
            return merge_fetches(
                [
                    fetch_nearby_cached(
                        src,
                        lat=center_lat,
                        lng=center_lng,
                        radius_m=DEFAULT_DISCOVERY_RADIUS_M,
                        categories=group,
                    )
                    for group in DISCOVERY_CATEGORY_GROUPS
                ]
            )

    raw_candidates = local_candidates
    if _needs_fallback(len(local_candidates), area_km2):
        fetch = fetch_fallback()
        if fetch.status == "ok":
            raw_candidates = merge_cross_source(local_candidates, fetch.candidates)
        elif not local_candidates:
            return {
                "status": fetch.status,
                "friends_supported": has_follow_support(),
                "places": [],
                "bundles": [],
            }

    profile = get_taste_profile(user_id)
    scored = score_candidates(
        user_id=user_id,
        candidates=raw_candidates,
        origin_lat=center_lat,
        origin_lng=center_lng,
        radius_m=radius_m,
        now=now,
    )
    filtered = apply_label_filters(scored, active_labels, profile, now=now)
    bundles = build_bundles(filtered, profile)

    return {
        "status": "ok",
        "friends_supported": has_follow_support(),
        "places": [serialize_scored_candidate(sc) for sc in filtered],
        "bundles": [b.to_dict() for b in bundles],
    }


def search_diary_places(user, query: str) -> list[Place]:
    term = query.strip()
    if not term:
        return []
    return list(
        Place.objects.for_user(user)
        .with_avg_rating()
        .prefetch_related("categories")
        .filter(
            Q(name__icontains=term)
            | Q(address__icontains=term)
            | Q(categories__name__icontains=term)
        )
        .distinct()[:20]
    )


def search_places(
    user,
    query: str,
    bbox: BBox,
    labels: list[str] | None = None,
    source: PlaceSource | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    diary_matches = search_diary_places(user, query)
    term = query.strip()

    if len(term) < 3:
        return {
            "diary_places": diary_matches,
            "around": [],
            "external_status": "skipped",
            "friends_supported": has_follow_support(),
        }

    src = source or get_place_source()
    coarse_bbox = bbox.rounded(3)
    resolution = resolve_search_term(term)

    local_hits = _search_local(coarse_bbox, term, resolution)
    if local_hits:
        # Overture answered: Geoapify (and its budget) only when it found nothing.
        fetch = FetchResult(status="ok", candidates=local_hits)
    elif resolution.kind == "category":
        # Category match + name match: OSM often tags a "Lanchonete X" as
        # restaurant/cafe, so the category alone misses it.
        fetch = merge_fetches(
            [
                fetch_search_cached(
                    src,
                    bbox=coarse_bbox,
                    text="",
                    categories=resolution.categories,
                    conditions=resolution.conditions,
                ),
                fetch_search_cached(src, bbox=coarse_bbox, text=term),
            ]
        )
    elif resolution.kind == "diet":
        fetch = fetch_search_cached(
            src,
            bbox=coarse_bbox,
            text="",
            categories=resolution.categories,
            conditions=resolution.conditions,
        )
    else:
        fetch = fetch_search_cached(
            src,
            bbox=coarse_bbox,
            text=term,
        )

    # Tier 2: semantic look-alikes in the same area (never for diet queries).
    semantic = _semantic_hits(coarse_bbox, term, resolution)

    if fetch.status != "ok" and not semantic:
        return {
            "diary_places": diary_matches,
            "around": [],
            "external_status": fetch.status,
            "friends_supported": has_follow_support(),
        }

    tier1 = (
        [c for c in fetch.candidates if coarse_bbox.contains(c.lat, c.lng)]
        if fetch.status == "ok"
        else []
    )
    tier2 = [
        c
        for c in merge_cross_source(tier1, semantic)[len(tier1) :]
        if coarse_bbox.contains(c.lat, c.lng)
    ]

    center_lat = round((coarse_bbox.south + coarse_bbox.north) / 2.0, 3)
    center_lng = round((coarse_bbox.west + coarse_bbox.east) / 2.0, 3)
    radius_m = max(
        500.0,
        haversine_m(center_lat, center_lng, coarse_bbox.north, coarse_bbox.east),
    )
    profile = get_taste_profile(user.id)

    def rank(candidates: list[Candidate]) -> list[ScoredCandidate]:
        scored = score_candidates(
            user_id=user.id,
            candidates=candidates,
            origin_lat=center_lat,
            origin_lng=center_lng,
            radius_m=radius_m,
            now=now,
        )
        if resolution.kind == "diet":
            if resolution.diet == "vegan":
                scored = [sc for sc in scored if sc.candidate.diet.get("vegan")]
            else:
                scored = [sc for sc in scored if is_vegan_or_vegetarian(sc.candidate)]
        return apply_label_filters(scored, labels or [], profile, now=now)

    # Each tier ranked on its own: a nearby look-alike never jumps ahead of a
    # real dictionary/name match ("sorvete", "pizza").
    ranked = rank(tier1) + (rank(tier2) if tier2 else [])
    return {
        "diary_places": diary_matches,
        "around": [serialize_scored_candidate(sc) for sc in ranked],
        "external_status": "ok",
        "friends_supported": has_follow_support(),
    }


def save_discovered_place(
    user,
    external_source: str,
    external_id: str,
    source: PlaceSource | None = None,
) -> tuple[Place, bool]:
    """Create or return the user's private Place linked to (external_source, external_id)."""
    existing = (
        Place.objects.for_user(user)
        .filter(external_source=external_source, external_id=external_id)
        .first()
    )
    if existing is not None:
        return existing, False

    if external_source == OvertureSource.source_name:
        candidate = get_local_source().get_by_id(external_id)
    else:
        candidate = get_cached_candidate(external_source, external_id)
    if candidate is None and external_source != OvertureSource.source_name:
        src = source or get_place_source()
        try:
            consume_budget(1)
            candidate = src.get_by_id(external_id)
        except (BudgetExhaustedError, PlaceSourceError):
            candidate = None

    if candidate is None:
        raise NoRecordFoundException("Discovered place could not be resolved.")

    try:
        place = Place.objects.create(
            user=user,
            name=candidate.name[:200],
            address=candidate.address[:300],
            latitude=Decimal(f"{candidate.lat:.7f}"),
            longitude=Decimal(f"{candidate.lng:.7f}"),
            coords_status=CoordsStatus.RESOLVED,
            status=PlaceStatus.WANT_TO_VISIT,
            external_source=candidate.external_source,
            external_id=candidate.external_id,
        )
    except IntegrityError:
        existing = Place.objects.for_user(user).get(
            external_source=external_source, external_id=external_id
        )
        return existing, False

    boora_names = map_candidate_to_boora_categories(candidate)
    if boora_names:
        matched_cats = []
        for cat_name in boora_names:
            cat = Category.objects.filter(name__iexact=cat_name).first()
            if cat is not None:
                matched_cats.append(cat)
        if matched_cats:
            PlaceCategory.objects.bulk_create(
                [PlaceCategory(place=place, category=cat) for cat in matched_cats]
            )

    return place, True
