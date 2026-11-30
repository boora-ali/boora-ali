"""Local Overture places (Postgres table) as a discovery source. No API, no budget."""

from __future__ import annotations

import math

from django.db.models import Q

from discovery.category_map import normalize_text
from discovery.models import OverturePlace
from discovery.overture.categories import category_filter_token
from discovery.ranking import haversine_m
from discovery.sources.base import BBox, Candidate, PlaceSource

OVERTURE_PAGE_SIZE = 60
# Pull more rows than needed (by confidence) before sorting by distance.
_OVERFETCH = 3
_METERS_PER_DEG_LAT = 111_320.0


def _category_q(categories: tuple[str, ...]) -> Q:
    q = Q()
    for cat in categories:
        q |= Q(categories__contains=category_filter_token(cat))
    return q


class OvertureSource(PlaceSource):
    source_name = "overture"

    def _query(self, bbox: BBox, categories: tuple[str, ...], text: str = ""):
        qs = OverturePlace.objects.filter(
            lat__range=(bbox.south, bbox.north),
            lng__range=(bbox.west, bbox.east),
        )
        if categories:
            qs = qs.filter(_category_q(categories))
        norm = normalize_text(text)
        if norm:
            qs = qs.filter(name_normalized__contains=norm)
        return qs

    @staticmethod
    def _closest(
        rows, lat: float, lng: float, limit: int, offset: int, max_m: float | None
    ) -> list[Candidate]:
        cands = [r.to_candidate() for r in rows]
        if max_m is not None:
            cands = [c for c in cands if haversine_m(lat, lng, c.lat, c.lng) <= max_m]
        cands.sort(key=lambda c: haversine_m(lat, lng, c.lat, c.lng))
        return cands[offset : offset + limit]

    def nearby(
        self,
        lat: float,
        lng: float,
        radius_m: int = 2000,
        categories: tuple[str, ...] = (),
        conditions: tuple[str, ...] = (),
        limit: int = OVERTURE_PAGE_SIZE,
        offset: int = 0,
    ) -> list[Candidate]:
        dlat = radius_m / _METERS_PER_DEG_LAT
        dlng = radius_m / (_METERS_PER_DEG_LAT * max(math.cos(math.radians(lat)), 0.01))
        box = BBox(south=lat - dlat, west=lng - dlng, north=lat + dlat, east=lng + dlng)
        rows = self._query(box, categories).order_by("-confidence")[
            : (offset + limit) * _OVERFETCH
        ]
        return self._closest(rows, lat, lng, limit, offset, max_m=float(radius_m))

    def search_name(
        self,
        bbox: BBox,
        text: str,
        categories: tuple[str, ...] = (),
        conditions: tuple[str, ...] = (),
        limit: int = OVERTURE_PAGE_SIZE,
        offset: int = 0,
    ) -> list[Candidate]:
        rows = self._query(bbox, categories, text).order_by("-confidence")[
            : (offset + limit) * _OVERFETCH
        ]
        center_lat = (bbox.south + bbox.north) / 2.0
        center_lng = (bbox.west + bbox.east) / 2.0
        return self._closest(rows, center_lat, center_lng, limit, offset, max_m=None)

    def get_by_id(self, external_id: str) -> Candidate | None:
        row = OverturePlace.objects.filter(gers_id=external_id).first()
        return row.to_candidate() if row else None
