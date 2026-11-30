import duckdb
import pytest

# Mirrors the columns of the Overture places schema that the extract reads.
_ROW = (
    "SELECT '{id}' AS id, "
    "{{'primary': '{name}'}} AS names, "
    "{conf}::DOUBLE AS confidence, "
    "'{basic}' AS basic_category, "
    "{{'primary': '{tax}'}} AS taxonomy, "
    "[{{'freeform': '{addr}', 'locality': 'Manaus', 'region': 'AM', "
    "'country': '{country}'}}] AS addresses, "
    "[{{'dataset': '{dataset}'}}] AS sources, "
    "{status} AS operating_status, "
    "['+55 92 3232-1234'] AS phones, "
    "['https://example.org'] AS websites, "
    "{{'xmin': {lng}::DOUBLE, 'ymin': {lat}::DOUBLE}} AS bbox"
)

OVERTURE_FIXTURE_ROWS = [
    # id, name, conf, basic, taxonomy, country, dataset, status, lat, lng
    (
        "teatro",
        "Teatro Amazonas",
        0.99,
        "music_venue",
        "music_venue",
        "BR",
        "meta",
        None,
        -3.130,
        -60.023,
    ),
    (
        "dentist",
        "Clínica Sorriso",
        0.9,
        "dental_clinic",
        "dental_clinic",
        "BR",
        "meta",
        None,
        -3.131,
        -60.024,
    ),
    (
        "lowconf",
        "Restaurante Talvez",
        0.3,
        "restaurant",
        "restaurant",
        "BR",
        "meta",
        None,
        -3.132,
        -60.025,
    ),
    (
        "foreign",
        "Parrilla Lejos",
        0.9,
        "restaurant",
        "steakhouse",
        "AR",
        "meta",
        None,
        -3.133,
        -60.026,
    ),
    (
        "osm",
        "Bar do OSM",
        0.9,
        "bar",
        "bar",
        "BR",
        "OpenStreetMap",
        None,
        -3.134,
        -60.027,
    ),
    (
        "closed",
        "Bar Fechado",
        0.9,
        "bar",
        "bar",
        "BR",
        "meta",
        "'permanently_closed'",
        -3.135,
        -60.028,
    ),
    (
        "lanchonete",
        "Lanchonete Ponto dos Sucos",
        0.73,
        "fast_food_restaurant",
        "fast_food_restaurant",
        "BR",
        "Microsoft",
        "'open'",
        -3.129,
        -60.022,
    ),
]


def write_overture_fixture(path, rows=OVERTURE_FIXTURE_ROWS) -> str:
    selects = [
        _ROW.format(
            id=r[0],
            name=r[1],
            conf=r[2],
            basic=r[3],
            tax=r[4],
            addr=f"Rua {r[0]}",
            country=r[5],
            dataset=r[6],
            status=r[7] or "NULL::VARCHAR",
            lat=r[8],
            lng=r[9],
        )
        for r in rows
    ]
    duckdb.sql(f"COPY ({' UNION ALL '.join(selects)}) TO '{path}' (FORMAT parquet)")
    return str(path)


@pytest.fixture
def overture_fixture_glob(tmp_path):
    return write_overture_fixture(tmp_path / "places.parquet")
