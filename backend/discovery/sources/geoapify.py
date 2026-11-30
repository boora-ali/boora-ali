from typing import Any

import httpx
from django.conf import settings

from discovery.category_map import DEFAULT_DISCOVERY_CATEGORIES
from discovery.sources.base import (
    BBox,
    Candidate,
    PlaceSource,
    PlaceSourceError,
    PlaceSourceTimeoutError,
)

GEOAPIFY_PLACES_URL = "https://api.geoapify.com/v2/places"
GEOAPIFY_PLACE_DETAILS_URL = "https://api.geoapify.com/v2/place-details"
GEOAPIFY_TIMEOUT_SECONDS = 4.0
GEOAPIFY_PAGE_SIZE = 20


def round_coord(value: float, decimals: int = 3) -> float:
    return round(float(value), decimals)


def _extract_diet(props: dict[str, Any]) -> dict[str, bool]:
    catering = props.get("catering") or {}
    diet_raw = catering.get("diet") or {}
    if not isinstance(diet_raw, dict):
        return {}
    return {
        "vegan": bool(diet_raw.get("vegan")),
        "vegetarian": bool(diet_raw.get("vegetarian")),
    }


def _extract_cuisine(props: dict[str, Any]) -> tuple[str, ...]:
    catering = props.get("catering") or {}
    raw = catering.get("cuisine")
    if not raw:
        return ()
    if isinstance(raw, str):
        parts = [
            p.strip().lower() for p in raw.replace(",", ";").split(";") if p.strip()
        ]
        return tuple(dict.fromkeys(parts))
    if isinstance(raw, list):
        parts = [str(p).strip().lower() for p in raw if str(p).strip()]
        return tuple(dict.fromkeys(parts))
    return ()


def _feature_to_candidate(feature: dict[str, Any]) -> Candidate | None:
    props = feature.get("properties") or {}
    place_id = props.get("place_id")
    name = (props.get("name") or "").strip()
    if not place_id or not name:
        return None

    lat = props.get("lat")
    lng = props.get("lon")
    if lat is None or lng is None:
        coords = (feature.get("geometry") or {}).get("coordinates") or []
        if len(coords) >= 2:
            lng, lat = coords[0], coords[1]
    if lat is None or lng is None:
        return None

    address = (
        props.get("formatted")
        or ", ".join(
            part
            for part in (props.get("address_line1"), props.get("address_line2"))
            if part
        )
        or ""
    ).strip()

    raw_categories = props.get("categories") or []
    categories = tuple(str(c) for c in raw_categories if c)
    raw_category = categories[-1] if categories else ""

    opening_hours = props.get("opening_hours")
    if opening_hours is not None:
        opening_hours = str(opening_hours).strip() or None

    return Candidate(
        external_source="geoapify",
        external_id=str(place_id),
        name=name,
        lat=float(lat),
        lng=float(lng),
        address=address,
        categories=categories,
        cuisine=_extract_cuisine(props),
        diet=_extract_diet(props),
        opening_hours=opening_hours,
        raw_category=raw_category,
    )


class GeoapifySource(PlaceSource):
    source_name = "geoapify"

    def __init__(
        self,
        api_key: str | None = None,
        timeout: float = GEOAPIFY_TIMEOUT_SECONDS,
        client: httpx.Client | None = None,
    ) -> None:
        self.api_key = (
            api_key
            if api_key is not None
            else getattr(settings, "GEOAPIFY_API_KEY", "")
        )
        self.timeout = timeout
        self._client = client

    def _get_json(self, url: str, params: dict[str, Any]) -> dict[str, Any]:
        if not self.api_key:
            raise PlaceSourceError("GEOAPIFY_API_KEY is not configured")
        full_params = {**params, "apiKey": self.api_key}
        try:
            if self._client is not None:
                response = self._client.get(
                    url, params=full_params, timeout=self.timeout
                )
            else:
                with httpx.Client(timeout=self.timeout) as client:
                    response = client.get(url, params=full_params)
            response.raise_for_status()
            return response.json()
        except httpx.TimeoutException as exc:
            raise PlaceSourceTimeoutError("Geoapify request timed out") from exc
        except (httpx.HTTPError, ValueError) as exc:
            raise PlaceSourceError(f"Geoapify request failed: {exc}") from exc

    def _parse_features(self, payload: dict[str, Any]) -> list[Candidate]:
        candidates: list[Candidate] = []
        for feature in payload.get("features") or []:
            cand = _feature_to_candidate(feature)
            if cand is not None:
                candidates.append(cand)
        return candidates

    def nearby(
        self,
        lat: float,
        lng: float,
        radius_m: int = 2000,
        categories: tuple[str, ...] = (),
        conditions: tuple[str, ...] = (),
        limit: int = GEOAPIFY_PAGE_SIZE,
        offset: int = 0,
    ) -> list[Candidate]:
        coarse_lat = round_coord(lat, 3)
        coarse_lng = round_coord(lng, 3)
        cats = categories or DEFAULT_DISCOVERY_CATEGORIES
        page_size = min(max(int(limit), 1), GEOAPIFY_PAGE_SIZE)

        params: dict[str, Any] = {
            "categories": ",".join(cats),
            "filter": f"circle:{coarse_lng},{coarse_lat},{int(radius_m)}",
            "bias": f"proximity:{coarse_lng},{coarse_lat}",
            "limit": page_size,
            "offset": max(int(offset), 0),
        }
        if conditions:
            params["conditions"] = ",".join(conditions)

        payload = self._get_json(GEOAPIFY_PLACES_URL, params)
        return self._parse_features(payload)

    def search_name(
        self,
        bbox: BBox,
        text: str,
        categories: tuple[str, ...] = (),
        conditions: tuple[str, ...] = (),
        limit: int = GEOAPIFY_PAGE_SIZE,
        offset: int = 0,
    ) -> list[Candidate]:
        coarse = bbox.rounded(3)
        cats = categories or DEFAULT_DISCOVERY_CATEGORIES
        page_size = min(max(int(limit), 1), GEOAPIFY_PAGE_SIZE)

        params: dict[str, Any] = {
            "categories": ",".join(cats),
            "filter": f"rect:{coarse.west},{coarse.south},{coarse.east},{coarse.north}",
            "limit": page_size,
            "offset": max(int(offset), 0),
        }
        if text.strip():
            params["name"] = text.strip()
        if conditions:
            params["conditions"] = ",".join(conditions)

        payload = self._get_json(GEOAPIFY_PLACES_URL, params)
        return self._parse_features(payload)

    def get_by_id(self, external_id: str) -> Candidate | None:
        payload = self._get_json(
            GEOAPIFY_PLACE_DETAILS_URL,
            {"id": external_id},
        )
        candidates = self._parse_features(payload)
        return candidates[0] if candidates else None
