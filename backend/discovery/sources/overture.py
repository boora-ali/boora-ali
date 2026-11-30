"""Local Overture places (Postgres table) as a discovery source. No API, no budget."""

from __future__ import annotations

import logging
import math

from django.db import DatabaseError, connection, transaction
from django.db.models import Q

from discovery.category_map import normalize_text
from discovery.embedding.model import MODEL_NAME
from discovery.models import OvertureEmbedding, OverturePlace
from discovery.overture.categories import category_filter_token
from discovery.ranking import haversine_m
from discovery.sources.base import BBox, Candidate, PlaceSource

OVERTURE_PAGE_SIZE = 60
# Pull more rows than needed (by confidence) before sorting by distance.
_OVERFETCH = 3
_METERS_PER_DEG_LAT = 111_320.0
# Semantic tier must not eat the ~300 ms search budget.
SEMANTIC_STATEMENT_TIMEOUT_MS = 120

logger = logging.getLogger(__name__)
# Discovery is "near me": a zoomed-out viewport (a state, all of Brazil) is
# clamped to ~22 km around its center so a request never scans ~1M rows.
MAX_QUERY_SPAN_DEG = 0.2


def _clamp(bbox: BBox) -> BBox:
    half = MAX_QUERY_SPAN_DEG / 2.0
    lat_c = (bbox.south + bbox.north) / 2.0
    lng_c = (bbox.west + bbox.east) / 2.0
    return BBox(
        south=max(bbox.south, lat_c - half),
        west=max(bbox.west, lng_c - half),
        north=min(bbox.north, lat_c + half),
        east=min(bbox.east, lng_c + half),
    )


def _whole_words(norm: str) -> str:
    escaped = "".join(c if c.isalnum() or c == " " else f"\\{c}" for c in norm)
    return f"(^|[^a-z0-9]){escaped}([^a-z0-9]|$)"


def _category_q(categories: tuple[str, ...]) -> Q:
    q = Q()
    for cat in categories:
        q |= Q(categories__contains=category_filter_token(cat))
    return q


class OvertureSource(PlaceSource):
    source_name = "overture"

    def _query(self, bbox: BBox, categories: tuple[str, ...], text: str = ""):
        bbox = _clamp(bbox)
        qs = OverturePlace.objects.filter(
            lat__range=(bbox.south, bbox.north),
            lng__range=(bbox.west, bbox.east),
        )
        if categories:
            qs = qs.filter(_category_q(categories))
        norm = normalize_text(text)
        if norm:
            # Whole words: "bar" finds "Bar do Armando", not "Sorveteria Barbarella".
            # Same POSIX pattern on Postgres (~*, GIN trigram-indexable) and SQLite.
            qs = qs.filter(name_normalized__contains=norm).filter(
                name_normalized__iregex=_whole_words(norm)
            )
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

    def semantic_search(
        self,
        bbox: BBox,
        vector: list[float],
        *,
        limit: int = OVERTURE_PAGE_SIZE,
        min_similarity: float = 0.60,
    ) -> list[Candidate]:
        """Places in the (clamped) area whose embedding is closest to `vector`.

        Exact cosine scan inside the area — no ANN index, so far-away look-alikes
        can never crowd out local results. Postgres + pgvector only. Any DB error
        or the statement timeout yields [] (search falls back to tier 1).
        """
        if connection.vendor != "postgresql" or not vector:
            return []
        try:
            rows = self._semantic_rows(_clamp(bbox), vector, limit, min_similarity)
        except DatabaseError:
            logger.warning("semantic search failed; tier 2 skipped", exc_info=True)
            return []
        return [row.to_candidate() for row in rows]

    def _semantic_rows(
        self, box: BBox, vector: list[float], limit: int, min_similarity: float
    ) -> list[OverturePlace]:
        place_t = OverturePlace._meta.db_table
        emb_t = OvertureEmbedding._meta.db_table
        literal = "[" + ",".join(f"{float(v):.6f}" for v in vector) + "]"
        timeout_ms = int(SEMANTIC_STATEMENT_TIMEOUT_MS)
        # Distance computed once in the subquery, filtered/ordered outside.
        sql = f"""
            SELECT * FROM (
                SELECT p.*, (e.embedding <=> %s::halfvec) AS distance
                FROM {place_t} p
                JOIN {emb_t} e ON e.gers_id = p.gers_id AND e.model = %s
                WHERE p.lat BETWEEN %s AND %s
                  AND p.lng BETWEEN %s AND %s
            ) scored
            WHERE scored.distance <= %s
            ORDER BY scored.distance
            LIMIT %s
        """  # noqa: S608 — table names are model constants
        params = [
            literal,
            MODEL_NAME,
            box.south,
            box.north,
            box.west,
            box.east,
            1.0 - min_similarity,
            limit,
        ]
        with transaction.atomic():
            with connection.cursor() as cur:
                cur.execute(f"SET LOCAL statement_timeout = {timeout_ms}")
            return list(OverturePlace.objects.raw(sql, params))
