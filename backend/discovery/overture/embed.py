"""Incremental semantic vectors for Overture places.

Only places without a vector for their current text (embed_hash) and model
are embedded; vectors of places that left the table are pruned.
"""

from __future__ import annotations

from collections.abc import Callable

from django.db.models import Exists, OuterRef

from discovery.embedding.model import (
    MODEL_NAME,
    embed_texts,
    place_embedding_text,
    text_hash,
)
from discovery.models import OvertureEmbedding, OverturePlace

EMBED_BATCH_SIZE = 20_000


def _pending():
    current = OvertureEmbedding.objects.filter(
        gers_id=OuterRef("gers_id"),
        text_hash=OuterRef("embed_hash"),
        model=MODEL_NAME,
    )
    return OverturePlace.objects.exclude(Exists(current)).order_by("pk")


def embed_batch(
    limit: int = EMBED_BATCH_SIZE,
    embed_fn: Callable[[list[str]], list[list[float]]] | None = None,
) -> int:
    """Embed up to `limit` pending places; returns how many were written."""
    places = list(
        _pending().only(
            "gers_id",
            "name",
            "overture_category",
            "basic_category",
            "locality",
            "embed_hash",
            "pk",
        )[:limit]
    )
    if not places:
        return 0
    texts = [
        place_embedding_text(
            p.name, p.overture_category or p.basic_category, p.locality
        )
        for p in places
    ]
    vectors = (embed_fn or embed_texts)(texts)
    # Hash from the text itself: rows loaded before embed_hash existed have it
    # blank — store the real hash and backfill the row, so the next weekly load
    # (which writes real hashes) does not re-embed everything.
    hashes = [text_hash(t) for t in texts]
    stale_rows = [p for p, h in zip(places, hashes, strict=True) if p.embed_hash != h]
    for p, h in zip(places, hashes, strict=True):
        p.embed_hash = h
    if stale_rows:
        OverturePlace.objects.bulk_update(stale_rows, ["embed_hash"], batch_size=1000)
    OvertureEmbedding.objects.bulk_create(
        [
            OvertureEmbedding(
                gers_id=p.gers_id,
                text_hash=h,
                model=MODEL_NAME,
                embedding=vec,
            )
            for p, h, vec in zip(places, hashes, vectors, strict=True)
        ],
        update_conflicts=True,
        unique_fields=["gers_id"],
        update_fields=["text_hash", "model", "embedding"],
        batch_size=1000,
    )
    return len(places)


def prune_orphans() -> int:
    """Delete vectors whose place is no longer in the table."""
    alive = OverturePlace.objects.filter(gers_id=OuterRef("gers_id"))
    deleted, _ = OvertureEmbedding.objects.exclude(Exists(alive)).delete()
    return deleted
