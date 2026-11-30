import math
from dataclasses import dataclass
from statistics import median

from django.apps import apps
from django.conf import settings
from django.db.models import Avg, Count, Q, Sum

from discovery.category_map import map_candidate_to_boora_categories, normalize_text
from discovery.sources.base import Candidate
from discovery.taste import TasteProfile
from places.models import Place, Visit

MIN_COMMUNITY_RATERS = 3

DEFAULT_WEIGHTS = {
    "taste": 0.35,
    "rating": 0.25,
    "distance": 0.20,
    "price": 0.10,
    "social": 0.10,
}


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in meters between two WGS84 points."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def has_follow_support() -> bool:
    """Return True only when a Follow model exists in installed Django apps."""
    for model in apps.get_models():
        if model.__name__ == "Follow":
            return True
    return False


@dataclass(frozen=True)
class CommunitySignal:
    avg_rating: float | None  # 0..10 scale, None when rater_count < 3
    rater_count: int
    save_count: int
    median_visit_price: float | None = None


@dataclass(frozen=True)
class SocialSignal:
    friends_count: int = 0
    friends_avg_rating: float | None = None


@dataclass(frozen=True)
class ScoringContext:
    origin_lat: float
    origin_lng: float
    radius_m: float = 2000.0
    community: CommunitySignal | None = None
    social: SocialSignal | None = None


def get_community_signals(
    external_keys: list[tuple[str, str]],
) -> dict[tuple[str, str], CommunitySignal]:
    """Aggregate anonymous community ratings (>= 3 distinct raters), saves, and median price."""
    if not external_keys:
        return {}

    sources = {s for s, _ in external_keys}
    ext_ids = {eid for _, eid in external_keys}

    # Save counts per external place (distinct users)
    save_rows = (
        Place.objects.filter(
            deleted_at__isnull=True,
            external_source__in=sources,
            external_id__in=ext_ids,
        )
        .values("external_source", "external_id")
        .annotate(save_count=Count("user_id", distinct=True))
    )
    saves_map = {
        (row["external_source"], row["external_id"]): int(row["save_count"])
        for row in save_rows
    }

    # Per-user average rating per external place so each distinct user counts once
    user_ratings = (
        Visit.objects.filter(
            deleted_at__isnull=True,
            place__deleted_at__isnull=True,
            place__external_source__in=sources,
            place__external_id__in=ext_ids,
            overall_rating__isnull=False,
        )
        .values("place__external_source", "place__external_id", "place__user_id")
        .annotate(user_avg=Avg("overall_rating"))
    )

    ratings_by_key: dict[tuple[str, str], list[float]] = {}
    for row in user_ratings:
        key = (row["place__external_source"], row["place__external_id"])
        ratings_by_key.setdefault(key, []).append(float(row["user_avg"]))

    # Median visit price per external place
    price_rows = (
        Visit.objects.filter(
            deleted_at__isnull=True,
            place__deleted_at__isnull=True,
            place__external_source__in=sources,
            place__external_id__in=ext_ids,
        )
        .values("id", "place__external_source", "place__external_id")
        .annotate(
            total_price=Sum("items__price", filter=Q(items__deleted_at__isnull=True))
        )
    )
    prices_by_key: dict[tuple[str, str], list[float]] = {}
    for row in price_rows:
        tp = row["total_price"]
        if tp is not None and float(tp) > 0:
            key = (row["place__external_source"], row["place__external_id"])
            prices_by_key.setdefault(key, []).append(float(tp))

    result: dict[tuple[str, str], CommunitySignal] = {}
    for key in external_keys:
        user_avgs = ratings_by_key.get(key, [])
        rater_count = len(user_avgs)
        avg_rating = (
            round(sum(user_avgs) / rater_count, 2)
            if rater_count >= MIN_COMMUNITY_RATERS
            else None
        )
        prices = prices_by_key.get(key, [])
        med_price = float(median(prices)) if prices else None
        result[key] = CommunitySignal(
            avg_rating=avg_rating,
            rater_count=rater_count if rater_count >= MIN_COMMUNITY_RATERS else 0,
            save_count=saves_map.get(key, 0),
            median_visit_price=med_price,
        )
    return result


def get_social_signals(
    user_id: int,
    external_keys: list[tuple[str, str]],
) -> dict[tuple[str, str], SocialSignal]:
    """Return friends' saves/ratings from followed public profiles, or empty if unsupported."""
    if not external_keys or not has_follow_support():
        return {}
    return {}


def candidate_taste_raw_weight(candidate: Candidate, profile: TasteProfile) -> float:
    boora_cats = [
        normalize_text(c) for c in map_candidate_to_boora_categories(candidate)
    ]
    weights = [
        profile.category_weights[c] for c in boora_cats if c in profile.category_weights
    ]
    if not weights:
        return 0.0
    # If any category has negative weight and no positive dominates, average reflects it
    return sum(weights) / len(weights)


def score(
    candidate: Candidate,
    profile: TasteProfile,
    context: ScoringContext,
) -> float:
    """Pure scoring function in [0.0, 1.0] combining taste, rating, distance, price, social."""
    weights = getattr(settings, "DISCOVERY_SCORE_WEIGHTS", DEFAULT_WEIGHTS)
    w_taste = float(weights.get("taste", DEFAULT_WEIGHTS["taste"]))
    w_rating = float(weights.get("rating", DEFAULT_WEIGHTS["rating"]))
    w_distance = float(weights.get("distance", DEFAULT_WEIGHTS["distance"]))
    w_price = float(weights.get("price", DEFAULT_WEIGHTS["price"]))
    w_social = float(weights.get("social", DEFAULT_WEIGHTS["social"]))

    # 1. Taste signal: map raw weight (-inf..+inf) into [0, 1] centered at 0.5 (neutral)
    raw_taste = candidate_taste_raw_weight(candidate, profile)
    taste_sig = 0.5 + 0.5 * math.tanh(raw_taste)

    # 2. Rating signal: friends' avg > community avg (>=3 raters) > 0
    rating_val: float | None = None
    if context.social and context.social.friends_avg_rating is not None:
        rating_val = context.social.friends_avg_rating
    elif context.community and context.community.avg_rating is not None:
        rating_val = context.community.avg_rating
    rating_sig = (
        max(0.0, min(1.0, rating_val / 10.0)) if rating_val is not None else 0.0
    )

    # 3. Distance signal: 1 - d / radius, clipped to [0, 1]
    dist_m = haversine_m(
        context.origin_lat, context.origin_lng, candidate.lat, candidate.lng
    )
    radius = max(float(context.radius_m), 1.0)
    distance_sig = max(0.0, min(1.0, 1.0 - (dist_m / radius)))

    # 4. Price match signal: 0.5 neutral when unknown
    cand_price = (
        context.community.median_visit_price if context.community is not None else None
    )
    if (
        profile.median_visit_price is not None
        and profile.median_visit_price > 0
        and cand_price is not None
        and cand_price > 0
    ):
        max_p = max(profile.median_visit_price, cand_price)
        price_sig = max(0.0, 1.0 - abs(cand_price - profile.median_visit_price) / max_p)
    else:
        price_sig = 0.5

    # 5. Social signal: log-scaled followed friends count
    friends_count = context.social.friends_count if context.social else 0
    social_sig = (
        min(1.0, math.log1p(friends_count) / math.log1p(5))
        if friends_count > 0
        else 0.0
    )

    total = (
        w_taste * taste_sig
        + w_rating * rating_sig
        + w_distance * distance_sig
        + w_price * price_sig
        + w_social * social_sig
    )
    return round(total, 4)
