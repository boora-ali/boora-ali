from discovery.category_map import normalize_text
from discovery.ranking import haversine_m
from discovery.sources.base import Candidate
from places.models import CoordsStatus, Place

NEARBY_DEDUPE_METERS = 50.0
NAME_SIMILARITY_THRESHOLD = 0.45


def _trigrams(text: str) -> set[str]:
    norm = normalize_text(text)
    if not norm:
        return set()
    padded = f"  {norm} "
    return {padded[i : i + 3] for i in range(len(padded) - 2)}


def trigram_similarity(a: str, b: str) -> float:
    ta = _trigrams(a)
    tb = _trigrams(b)
    if not ta or not tb:
        return 0.0
    union = ta | tb
    if not union:
        return 0.0
    return len(ta & tb) / len(union)


def find_already_in_diary(
    user_id: int,
    candidates: list[Candidate],
) -> dict[tuple[str, str], str]:
    """Return mapping (external_source, external_id) -> diary Place.public_id."""
    if not candidates:
        return {}

    user_places = list(
        Place.objects.filter(user_id=user_id, deleted_at__isnull=True).values(
            "public_id",
            "name",
            "external_source",
            "external_id",
            "latitude",
            "longitude",
            "coords_status",
        )
    )
    if not user_places:
        return {}

    by_external: dict[tuple[str, str], str] = {}
    geo_places: list[dict] = []
    for place in user_places:
        pid = str(place["public_id"])
        if place["external_source"] and place["external_id"]:
            by_external[(place["external_source"], place["external_id"])] = pid
        if (
            place["latitude"] is not None
            and place["longitude"] is not None
            and place["coords_status"] == CoordsStatus.RESOLVED
        ):
            geo_places.append(
                {
                    "public_id": pid,
                    "name": place["name"],
                    "lat": float(place["latitude"]),
                    "lng": float(place["longitude"]),
                }
            )

    matched: dict[tuple[str, str], str] = {}
    for cand in candidates:
        key = (cand.external_source, cand.external_id)
        if key in by_external:
            matched[key] = by_external[key]
            continue

        for place in geo_places:
            dist = haversine_m(cand.lat, cand.lng, place["lat"], place["lng"])
            if dist <= NEARBY_DEDUPE_METERS:
                if (
                    trigram_similarity(cand.name, place["name"])
                    >= NAME_SIMILARITY_THRESHOLD
                ):
                    matched[key] = place["public_id"]
                    break

    return matched


def merge_cross_source(
    primary: list[Candidate], secondary: list[Candidate]
) -> list[Candidate]:
    """Keep every primary candidate; add secondary ones that are not the same place.

    Same place = same (source, id), or within NEARBY_DEDUPE_METERS with a
    similar name (e.g. Overture "Teatro Amazonas" vs Geoapify
    "Teatro Amazonas (Manaus)").
    """
    merged = list(primary)
    seen = {(c.external_source, c.external_id) for c in primary}
    for cand in secondary:
        key = (cand.external_source, cand.external_id)
        if key in seen:
            continue
        duplicate = any(
            haversine_m(cand.lat, cand.lng, p.lat, p.lng) <= NEARBY_DEDUPE_METERS
            and trigram_similarity(cand.name, p.name) >= NAME_SIMILARITY_THRESHOLD
            for p in primary
        )
        if not duplicate:
            seen.add(key)
            merged.append(cand)
    return merged
