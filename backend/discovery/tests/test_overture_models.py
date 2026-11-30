import pytest

from discovery.models import OvertureImport, OverturePlace


@pytest.mark.django_db
def test_to_candidate_maps_fields():
    place = OverturePlace.objects.create(
        gers_id="08f-teatro",
        name="Teatro Amazonas",
        name_normalized="teatro amazonas",
        lat=-3.130,
        lng=-60.023,
        overture_category="theatre_venue",
        basic_category="theatre_venue",
        categories="|entertainment.culture.theatre|tourism.sights|",
        address="Av. Eduardo Ribeiro, 659",
        confidence=0.99,
        release="2026-11-18.0",
    )

    cand = place.to_candidate()

    assert cand.external_source == "overture"
    assert cand.external_id == "08f-teatro"
    assert cand.name == "Teatro Amazonas"
    assert (cand.lat, cand.lng) == (-3.130, -60.023)
    assert cand.address == "Av. Eduardo Ribeiro, 659"
    assert cand.categories == ("entertainment.culture.theatre", "tourism.sights")
    assert cand.raw_category == "theatre_venue"
    assert cand.opening_hours is None


@pytest.mark.django_db
def test_import_record_defaults():
    rec = OvertureImport.objects.create(release="2026-11-18.0")
    assert rec.status == OvertureImport.Status.RUNNING
    assert rec.full is True
    assert rec.row_count is None
    assert rec.started_at is not None


def test_canonical_index_names_match_model_meta():
    names = {idx.name for idx in OverturePlace._meta.indexes}
    assert set(OverturePlace.CANONICAL_INDEX_NAMES) <= names
