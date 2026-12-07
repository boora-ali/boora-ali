from datetime import timedelta

import pytest
from django.utils import timezone
from model_bakery import baker

from places.models import Place, PlaceStatus, Visit, VisitItem

pytestmark = pytest.mark.django_db

URL = "/api/quick-entry/"


def _items():
    return [
        {"name": "Espresso", "price": "12.50", "type": "coffee", "rating": 9},
        {"name": "Pão", "would_order_again": True},
    ]


def test_quick_entry_new_place_creates_all(auth_client, user):
    resp = auth_client.post(
        URL,
        {"place": {"name": "Casa monsenhor"}, "items": _items()},
        format="json",
    )
    assert resp.status_code == 201
    place = Place.objects.get()
    visit = Visit.objects.get()
    assert place.status == PlaceStatus.VISITED
    assert place.user == user
    assert visit.place == place
    assert VisitItem.objects.filter(visit=visit).count() == 2
    assert resp.data["place_public_id"] == str(place.public_id)
    assert resp.data["visit_public_id"] == str(visit.public_id)
    assert len(resp.data["item_public_ids"]) == 2


def test_quick_entry_existing_place(auth_client, user):
    p = baker.make(Place, user=user, status=PlaceStatus.VISITED)
    resp = auth_client.post(
        URL, {"place": {"public_id": str(p.public_id)}}, format="json"
    )
    assert resp.status_code == 201
    assert Place.objects.count() == 1
    assert Visit.objects.get().place == p


def test_quick_entry_flips_want_to_visit_to_visited(auth_client, user):
    p = baker.make(Place, user=user, status=PlaceStatus.WANT_TO_VISIT)
    auth_client.post(URL, {"place": {"public_id": str(p.public_id)}}, format="json")
    p.refresh_from_db()
    assert p.status == PlaceStatus.VISITED


@pytest.mark.parametrize("st", [PlaceStatus.FAVORITE, PlaceStatus.WOULD_NOT_RETURN])
def test_quick_entry_keeps_favorite_status(auth_client, user, st):
    p = baker.make(Place, user=user, status=st)
    auth_client.post(URL, {"place": {"public_id": str(p.public_id)}}, format="json")
    p.refresh_from_db()
    assert p.status == st


def test_quick_entry_foreign_place_404(auth_client, other_user):
    p = baker.make(Place, user=other_user)
    resp = auth_client.post(
        URL, {"place": {"public_id": str(p.public_id)}}, format="json"
    )
    assert resp.status_code == 404
    assert Visit.objects.count() == 0


def test_quick_entry_trashed_place_404(auth_client, user):
    p = baker.make(Place, user=user, deleted_at=timezone.now())
    resp = auth_client.post(
        URL, {"place": {"public_id": str(p.public_id)}}, format="json"
    )
    assert resp.status_code == 404
    assert Visit.objects.count() == 0


def test_quick_entry_rolls_back_on_invalid_item(auth_client):
    resp = auth_client.post(
        URL,
        {"place": {"name": "X"}, "items": [{"name": "a", "price": "-1"}]},
        format="json",
    )
    assert resp.status_code == 400
    assert Place.objects.count() == 0
    assert Visit.objects.count() == 0


def test_quick_entry_empty_items(auth_client):
    resp = auth_client.post(URL, {"place": {"name": "X"}, "items": []}, format="json")
    assert resp.status_code == 201
    assert resp.data["item_public_ids"] == []
    assert VisitItem.objects.count() == 0


def test_quick_entry_defaults_visited_at_now(auth_client):
    auth_client.post(URL, {"place": {"name": "X"}}, format="json")
    delta = abs(timezone.now() - Visit.objects.get().visited_at)
    assert delta < timedelta(seconds=5)


def test_quick_entry_place_requires_exactly_one_of(auth_client):
    r1 = auth_client.post(URL, {"place": {}}, format="json")
    r2 = auth_client.post(
        URL,
        {"place": {"name": "X", "public_id": "7f1b3a0e-0000-4000-8000-000000000000"}},
        format="json",
    )
    assert r1.status_code == 400
    assert r2.status_code == 400


def test_quick_entry_unauthenticated_401(api_client):
    resp = api_client.post(URL, {"place": {"name": "X"}}, format="json")
    assert resp.status_code == 401


def test_quick_entry_rejects_more_than_50_items(auth_client, user):
    resp = auth_client.post(
        URL,
        {"place": {"name": "Muitos"}, "items": [{"name": f"i{n}"} for n in range(51)]},
        format="json",
    )
    assert resp.status_code == 400
    assert "items" in resp.data["field_errors"]
    assert Place.objects.count() == 0
