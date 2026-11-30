import duckdb
import pytest

from discovery.overture.extract import (
    BRAZIL_BBOX,
    OvertureExtractError,
    extract_places,
)
from discovery.sources.base import BBox


def _ids(path) -> set[str]:
    return {r[0] for r in duckdb.sql(f"SELECT gers_id FROM '{path}'").fetchall()}


def test_extract_keeps_only_discovery_rows(tmp_path, overture_fixture_glob):
    out = tmp_path / "out.parquet"
    n = extract_places("test", out, source_glob=overture_fixture_glob)
    # dentist: not allowlisted · lowconf: < 0.5 · foreign: not BR
    # osm: OpenStreetMap source · closed: operating_status closed
    assert _ids(out) == {"teatro", "lanchonete"}
    assert n == 2


def test_extract_columns_and_coords(tmp_path, overture_fixture_glob):
    out = tmp_path / "out.parquet"
    extract_places("test", out, source_glob=overture_fixture_glob)
    row = duckdb.sql(
        "SELECT name, lat, lng, overture_category, basic_category, address, "
        f"locality, region, phone, website, confidence FROM '{out}' "
        "WHERE gers_id = 'teatro'"
    ).fetchall()[0]
    assert row[0] == "Teatro Amazonas"
    assert row[1] == pytest.approx(-3.130)
    assert row[2] == pytest.approx(-60.023)
    assert row[3:5] == ("music_venue", "music_venue")
    assert row[5:8] == ("Rua teatro", "Manaus", "AM")
    assert row[8] == "+55 92 3232-1234"
    assert row[9] == "https://example.org"
    assert row[10] == pytest.approx(0.99)


def test_extract_respects_bbox(tmp_path, overture_fixture_glob):
    out = tmp_path / "out.parquet"
    # Box that only contains the lanchonete (-3.129, -60.022).
    box = BBox(south=-3.1295, west=-60.0225, north=-3.1285, east=-60.0215)
    assert extract_places("test", out, source_glob=overture_fixture_glob, bbox=box) == 1
    assert _ids(out) == {"lanchonete"}


def test_brazil_bbox_values():
    assert BRAZIL_BBOX == BBox(south=-33.8, west=-74.0, north=5.3, east=-34.7)


def test_extract_schema_mismatch_raises(tmp_path):
    bad = tmp_path / "bad.parquet"
    duckdb.sql(f"COPY (SELECT 1 AS id) TO '{bad}' (FORMAT parquet)")
    with pytest.raises(OvertureExtractError):
        extract_places("test", tmp_path / "o.parquet", source_glob=str(bad))


def test_s3_connection_ignores_ambient_aws_credentials(monkeypatch):
    """The app's own S3/R2 credentials must never be sent to the public Overture bucket."""
    from discovery.overture.extract import _connect

    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "minioadmin")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "minioadmin")
    con = _connect("s3://overturemaps-us-west-2/release/x/theme=places/type=place/*")
    try:
        rows = con.execute(
            "SELECT name, provider FROM duckdb_secrets() WHERE type = 's3'"
        ).fetchall()
        assert rows == [("overture_public", "config")]
        (key_id,) = con.execute(
            "SELECT current_setting('s3_access_key_id')"
        ).fetchall()[0]
        assert key_id in ("", None)
    finally:
        con.close()


def test_extract_excludes_osm_in_any_source_position(tmp_path):
    """ODbL: drop a record if OpenStreetMap is any of its sources, not just the first."""
    src = tmp_path / "multi.parquet"
    duckdb.sql(
        "COPY (SELECT 'mixed' AS id, {'primary': 'Bar Misto'} AS names, "
        "0.9::DOUBLE AS confidence, 'bar' AS basic_category, "
        "{'primary': 'bar'} AS taxonomy, "
        "[{'freeform': 'Rua', 'locality': 'Manaus', 'region': 'AM', 'country': 'BR'}]"
        " AS addresses, "
        "[{'dataset': 'meta'}, {'dataset': 'OpenStreetMap'}] AS sources, "
        "NULL::VARCHAR AS operating_status, []::VARCHAR[] AS phones, "
        "[]::VARCHAR[] AS websites, "
        "{'xmin': -60.02::DOUBLE, 'ymin': -3.13::DOUBLE} AS bbox) "
        f"TO '{src}' (FORMAT parquet)"
    )
    out = tmp_path / "out.parquet"
    assert extract_places("test", out, source_glob=str(src)) == 0
