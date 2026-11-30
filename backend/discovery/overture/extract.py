"""Extract discovery-relevant Overture places (Brazil) with DuckDB into a Parquet file."""

from __future__ import annotations

import re
import urllib.request
from pathlib import Path

import duckdb

from discovery.overture.categories import OVERTURE_ALLOWLIST
from discovery.sources.base import BBox

OVERTURE_BUCKET = "overturemaps-us-west-2"
OVERTURE_REGION = "us-west-2"
RELEASE_LISTING_URL = (
    f"https://{OVERTURE_BUCKET}.s3.amazonaws.com/"
    "?list-type=2&prefix=release/&delimiter=/"
)
BRAZIL_BBOX = BBox(south=-33.8, west=-74.0, north=5.3, east=-34.7)
MIN_CONFIDENCE = 0.5
DUCKDB_MEMORY_LIMIT = "2GB"
DUCKDB_THREADS = 2

_RELEASE_RE = re.compile(r"<Prefix>release/([^/<]+)/</Prefix>")


class OvertureExtractError(Exception):
    """Raised when the Overture release cannot be read or filtered."""


def latest_release(timeout: float = 30) -> str:
    """Return the newest Overture release name (e.g. '2026-11-18.0')."""
    try:
        # Constant https URL (no user input): B310 scheme concern does not apply.
        with urllib.request.urlopen(RELEASE_LISTING_URL, timeout=timeout) as resp:  # noqa: S310 # nosec B310
            body = resp.read().decode()
    except OSError as exc:
        raise OvertureExtractError(f"cannot list Overture releases: {exc}") from exc
    releases = _RELEASE_RE.findall(body)
    if not releases:
        raise OvertureExtractError("no Overture releases found")
    return max(releases)


RELEASE_NAME_RE = re.compile(r"^\d{4}-\d{2}-\d{2}\.\d+$")


def _s3_glob(release: str) -> str:
    if not RELEASE_NAME_RE.match(release):
        raise OvertureExtractError(f"invalid release name: {release!r}")
    return f"s3://{OVERTURE_BUCKET}/release/{release}/theme=places/type=place/*"


_EXTRACT_SQL = """
    CREATE OR REPLACE TEMP TABLE extracted AS
    SELECT
        id AS gers_id,
        names.primary AS name,
        bbox.ymin AS lat,
        bbox.xmin AS lng,
        taxonomy.primary AS overture_category,
        basic_category,
        addresses[1].freeform AS address,
        addresses[1].locality AS locality,
        addresses[1].region AS region,
        phones[1] AS phone,
        websites[1] AS website,
        confidence
    FROM read_parquet($src, hive_partitioning = true)
    WHERE bbox.xmin BETWEEN $west AND $east
      AND bbox.ymin BETWEEN $south AND $north
      AND addresses[1].country = 'BR'
      AND confidence >= $min_conf
      AND list_contains($allow, basic_category)
      AND coalesce(operating_status, '') NOT ILIKE '%closed%'
      AND len(list_filter(
            coalesce(sources, []),
            lambda s: coalesce(s.dataset, '') ILIKE '%openstreetmap%'
          )) = 0
      AND names.primary IS NOT NULL
"""


def _connect(src: str, *, temp_dir: Path | None = None) -> duckdb.DuckDBPyConnection:
    """DuckDB connection with import limits; anonymous access for the public bucket.

    An explicit config secret with empty keys stops DuckDB from picking up the
    app's own AWS_* env credentials (VersityGW/R2), which the public Overture
    bucket rejects with 403 — and which must never leave our infrastructure.
    """
    con = duckdb.connect()
    con.execute(f"SET memory_limit='{DUCKDB_MEMORY_LIMIT}'")
    con.execute(f"SET threads={DUCKDB_THREADS}")
    con.execute("SET enable_progress_bar=false")
    if temp_dir is not None:
        con.execute(f"SET temp_directory='{temp_dir}'")
    if src.startswith("s3://"):
        con.execute("INSTALL httpfs; LOAD httpfs;")
        con.execute(
            "CREATE SECRET overture_public ("
            "TYPE s3, PROVIDER config, KEY_ID '', SECRET '', "
            f"REGION '{OVERTURE_REGION}')"
        )
        # Legacy settings are seeded from AWS_* env vars too: blank them.
        for setting in ("s3_access_key_id", "s3_secret_access_key", "s3_session_token"):
            con.execute(f"SET {setting}=''")
        con.execute(f"SET s3_region='{OVERTURE_REGION}'")
    return con


def extract_places(
    release: str,
    out_path: Path,
    *,
    source_glob: str | None = None,
    bbox: BBox = BRAZIL_BBOX,
    temp_dir: Path | None = None,
) -> int:
    """Filter the release down to discovery places and write them to `out_path`.

    Returns the number of rows written.
    """
    src = source_glob or _s3_glob(release)
    out = str(out_path).replace("'", "''")
    try:
        con = _connect(src, temp_dir=temp_dir)
    except duckdb.Error as exc:
        raise OvertureExtractError(f"extract setup failed: {exc}") from exc
    try:
        # All values are bound parameters; the SQL text is a constant.
        con.execute(
            _EXTRACT_SQL,
            {
                "src": src,
                "west": bbox.west,
                "east": bbox.east,
                "south": bbox.south,
                "north": bbox.north,
                "min_conf": MIN_CONFIDENCE,
                "allow": sorted(OVERTURE_ALLOWLIST),
            },
        )
        # COPY targets can't be parameters; the path is ours (tempdir), quoted.
        con.execute(f"COPY extracted TO '{out}' (FORMAT parquet)")
        (count,) = con.execute(
            "SELECT count(*) FROM read_parquet(?)", [str(out_path)]
        ).fetchone()
        return int(count)
    except duckdb.Error as exc:
        raise OvertureExtractError(f"extract failed: {exc}") from exc
    finally:
        con.close()
