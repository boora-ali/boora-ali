"""Load an extracted Overture Parquet into OverturePlace, replacing all rows atomically."""

from __future__ import annotations

import logging
from collections.abc import Iterator
from pathlib import Path

import duckdb
from django.db import connection, transaction

from discovery.category_map import normalize_text
from discovery.embedding.model import place_embedding_text, text_hash
from discovery.models import OverturePlace
from discovery.overture.categories import encode_categories, to_geoapify_categories

logger = logging.getLogger(__name__)

_PARQUET_COLUMNS = (
    "gers_id",
    "name",
    "lat",
    "lng",
    "overture_category",
    "basic_category",
    "address",
    "locality",
    "region",
    "phone",
    "website",
    "confidence",
)
# Column list is a module constant; the file path is a bound parameter.
_SELECT_PARQUET_SQL = (
    "SELECT " + ", ".join(_PARQUET_COLUMNS) + " FROM read_parquet(?)"  # nosec B608
)
_TEXT_LIMITS = {
    f.name: f.max_length
    for f in OverturePlace._meta.get_fields()
    if getattr(f, "max_length", None)
}
DB_COLUMNS = (
    "gers_id",
    "name",
    "name_normalized",
    "lat",
    "lng",
    "overture_category",
    "basic_category",
    "categories",
    "address",
    "locality",
    "region",
    "phone",
    "website",
    "confidence",
    "release",
    "embed_hash",
)


def _clip(field: str, value: str | None) -> str:
    text = value or ""
    limit = _TEXT_LIMITS.get(field)
    return text[:limit] if limit else text


def _iter_rows(parquet_path: Path, release: str, batch_size: int) -> Iterator[tuple]:
    con = duckdb.connect()
    try:
        con.execute(_SELECT_PARQUET_SQL, [str(parquet_path)])
        while batch := con.fetchmany(batch_size):
            for rec in batch:
                r = dict(zip(_PARQUET_COLUMNS, rec, strict=True))
                cats = to_geoapify_categories(
                    r["overture_category"], r["basic_category"]
                )
                yield (
                    _clip("gers_id", r["gers_id"]),
                    _clip("name", r["name"]),
                    _clip("name_normalized", normalize_text(r["name"] or "")),
                    float(r["lat"]),
                    float(r["lng"]),
                    _clip("overture_category", r["overture_category"]),
                    _clip("basic_category", r["basic_category"]),
                    encode_categories(cats),
                    _clip("address", r["address"]),
                    _clip("locality", r["locality"]),
                    _clip("region", r["region"]),
                    _clip("phone", r["phone"]),
                    _clip("website", r["website"]),
                    float(r["confidence"]),
                    _clip("release", release),
                    text_hash(
                        place_embedding_text(
                            r["name"] or "",
                            r["overture_category"] or r["basic_category"] or "",
                            r["locality"] or "",
                        )
                    ),
                )
    finally:
        con.close()


def _vacuum_analyze(table: str) -> None:
    """Housekeeping after the committed swap; failure must not fail the import."""
    try:
        with connection.cursor() as cur:
            cur.execute(f"VACUUM ANALYZE {table}")
    except Exception:  # noqa: BLE001
        logger.warning("VACUUM ANALYZE %s failed; autovacuum will catch up", table)


def load_release(parquet_path: Path, release: str, *, batch_size: int = 50_000) -> int:
    """Replace every OverturePlace row with the rows in `parquet_path`.

    One transaction: readers keep seeing the previous release (MVCC) until
    commit, and any error rolls back to it.
    """
    table = OverturePlace._meta.db_table
    rows = _iter_rows(parquet_path, release, batch_size)
    count = 0

    if connection.vendor == "postgresql":
        with transaction.atomic(), connection.cursor() as cur:
            # `table` is OverturePlace._meta.db_table (model constant, not input).
            cur.execute(f"DELETE FROM {table}")  # noqa: S608 # nosec B608
            copy_sql = f"COPY {table} ({', '.join(DB_COLUMNS)}) FROM STDIN"
            with cur.cursor.copy(copy_sql) as copy:
                for row in rows:
                    copy.write_row(row)
                    count += 1
        _vacuum_analyze(table)
        return count

    with transaction.atomic():
        OverturePlace.objects.all().delete()
        batch: list[OverturePlace] = []
        for row in rows:
            batch.append(OverturePlace(**dict(zip(DB_COLUMNS, row, strict=True))))
            if len(batch) >= batch_size:
                OverturePlace.objects.bulk_create(batch)
                count += len(batch)
                batch = []
        if batch:
            OverturePlace.objects.bulk_create(batch)
            count += len(batch)
    return count
