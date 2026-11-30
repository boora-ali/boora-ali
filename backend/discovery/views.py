from django.conf import settings
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.throttles import RateLimitHeadersMixin
from discovery.ranking import has_follow_support
from discovery.serializers import SaveDiscoveredPlaceSerializer
from discovery.services import (
    discover_places,
    save_discovered_place,
    search_places,
)
from discovery.sources.base import BBox
from discovery.throttles import DiscoveryRateThrottle, DiscoverySearchRateThrottle
from places.serializers import PlaceDetailSerializer, PlaceListSerializer


def _parse_float(value: str | None, field: str) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError) as exc:
        raise ValidationError({field: f"Invalid numeric parameter: {field}"}) from exc


def _parse_bbox(raw: str | None) -> BBox | None:
    if not raw:
        return None
    parts = [p.strip() for p in raw.split(",")]
    if len(parts) != 4:
        raise ValidationError(
            {"bbox": "bbox must have 4 comma-separated floats: south,west,north,east"}
        )
    try:
        south, west, north, east = (round(float(p), 3) for p in parts)
    except ValueError as exc:
        raise ValidationError(
            {"bbox": "bbox coordinates must be valid numbers"}
        ) from exc
    if south > north or west > east:
        raise ValidationError({"bbox": "bbox south<=north and west<=east required"})
    return BBox(south=south, west=west, north=north, east=east)


def _parse_labels(request) -> list[str]:
    values = request.query_params.getlist("labels")
    parsed: list[str] = []
    for raw in values:
        for item in raw.split(","):
            cleaned = item.strip()
            if cleaned:
                parsed.append(cleaned)
    return parsed


class DiscoveryConfigView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            {
                "enabled": bool(getattr(settings, "DISCOVERY_ENABLED", False)),
                "friends_supported": has_follow_support(),
            }
        )


class DiscoveryView(RateLimitHeadersMixin, APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [DiscoveryRateThrottle]
    throttle_scope = "discovery"

    def get(self, request):
        bbox = _parse_bbox(request.query_params.get("bbox"))
        lat = _parse_float(request.query_params.get("lat"), "lat")
        lng = _parse_float(request.query_params.get("lng"), "lng")

        if bbox is None and (lat is None or lng is None):
            raise ValidationError(
                {"detail": "Either lat and lng or bbox query parameters are required."}
            )

        # Round immediately in the view before any downstream processing
        coarse_lat = round(lat, 3) if lat is not None else None
        coarse_lng = round(lng, 3) if lng is not None else None
        labels = _parse_labels(request)

        payload = discover_places(
            user_id=request.user.id,
            lat=coarse_lat,
            lng=coarse_lng,
            bbox=bbox,
            labels=labels,
        )
        return Response(payload)


class DiscoverySearchView(RateLimitHeadersMixin, APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [DiscoverySearchRateThrottle]
    throttle_scope = "discovery_search"

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        bbox = _parse_bbox(request.query_params.get("bbox"))
        if bbox is None:
            raise ValidationError({"bbox": "bbox query parameter is required."})

        labels = _parse_labels(request)
        result = search_places(
            user=request.user,
            query=q,
            bbox=bbox,
            labels=labels,
        )
        diary_data = PlaceListSerializer(
            result["diary_places"],
            many=True,
            context={"request": request},
        ).data
        return Response(
            {
                "diary": diary_data,
                "around": result["around"],
                "external_status": result["external_status"],
                "friends_supported": result["friends_supported"],
            }
        )


class DiscoverySaveView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = SaveDiscoveredPlaceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        place, created = save_discovered_place(
            user=request.user,
            external_source=serializer.validated_data["external_source"],
            external_id=serializer.validated_data["external_id"],
        )
        place_data = PlaceDetailSerializer(
            place,
            context={"request": request},
        ).data
        return Response(
            {
                "created": created,
                "place": place_data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )
