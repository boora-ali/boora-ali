import math

import pytest

from discovery.embedding.model import DIM, MODEL_NAME
from discovery.models import OvertureEmbedding, OverturePlace
from discovery.sources.base import BBox
from discovery.sources.overture import OvertureSource

AREA = BBox(south=-3.14, west=-60.03, north=-3.12, east=-60.01)
BRAZIL = BBox(south=-33.8, west=-74.0, north=5.3, east=-30.0)


def unit(*head: float) -> list[float]:
    vec = list(head) + [0.0] * (DIM - len(head))
    norm = math.sqrt(sum(v * v for v in vec))
    return [v / norm for v in vec]


def place(gers_id, lat, lng, vector, model=MODEL_NAME):
    OverturePlace.objects.create(
        gers_id=gers_id,
        name=gers_id,
        name_normalized=gers_id,
        lat=lat,
        lng=lng,
        confidence=0.9,
        release="r1",
    )
    OvertureEmbedding.objects.create(
        gers_id=gers_id, text_hash="h", model=model, embedding=vector
    )


@pytest.mark.postgres
@pytest.mark.django_db
def test_semantic_search_orders_by_similarity_inside_area():
    place("a", -3.130, -60.020, unit(1, 0))  # cos with q = 0.80
    place("b", -3.131, -60.021, unit(1, 0.3))  # closest to q
    place("c", -3.132, -60.022, unit(0, 1))  # cos with q = 0.60 * ... below threshold
    q = unit(0.8, 0.6)
    ids = [
        c.external_id
        for c in OvertureSource().semantic_search(AREA, q, min_similarity=0.75)
    ]
    assert ids == ["b", "a"]


@pytest.mark.postgres
@pytest.mark.django_db
def test_semantic_search_respects_clamped_area():
    # Same vector as the query, but far from the center of a Brazil-sized viewport.
    place("near", -14.25, -52.00, unit(1, 0))
    place("far", -3.13, -60.02, unit(1, 0))
    ids = [c.external_id for c in OvertureSource().semantic_search(BRAZIL, unit(1, 0))]
    assert ids == ["near"]


@pytest.mark.postgres
@pytest.mark.django_db
def test_semantic_search_ignores_other_model_rows():
    place("old", -3.130, -60.020, unit(1, 0), model="old-model")
    assert OvertureSource().semantic_search(AREA, unit(1, 0)) == []


@pytest.mark.django_db
def test_semantic_search_is_noop_on_sqlite(settings):
    from django.db import connection

    if connection.vendor == "postgresql":
        pytest.skip("SQLite-only behaviour")
    assert OvertureSource().semantic_search(AREA, unit(1, 0)) == []


def test_semantic_sql_table_names_match_models():
    from discovery.sources.overture import _SEMANTIC_SQL

    assert f"FROM {OverturePlace._meta.db_table} p" in _SEMANTIC_SQL
    assert f"JOIN {OvertureEmbedding._meta.db_table} e" in _SEMANTIC_SQL
