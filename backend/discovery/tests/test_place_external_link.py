import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError
from model_bakery import baker
from rest_framework.request import Request
from rest_framework.test import APIRequestFactory

from places.models import Place
from places.serializers import (
    PlaceDetailSerializer,
    PlaceListSerializer,
    PlaceWriteSerializer,
)

User = get_user_model()


@pytest.mark.django_db
class TestPlaceExternalLink:
    def test_duplicate_external_id_per_user_fails(self):
        user = baker.make(User)
        Place.objects.create(
            user=user,
            name="Churrascaria A",
            external_source="geoapify",
            external_id="ext-123",
        )
        with pytest.raises(IntegrityError):
            Place.objects.create(
                user=user,
                name="Churrascaria A dup",
                external_source="geoapify",
                external_id="ext-123",
            )

    def test_same_external_id_for_two_users_succeeds(self):
        u1 = baker.make(User)
        u2 = baker.make(User)
        p1 = Place.objects.create(
            user=u1,
            name="Churrascaria A",
            external_source="geoapify",
            external_id="ext-123",
        )
        p2 = Place.objects.create(
            user=u2,
            name="Churrascaria A",
            external_source="geoapify",
            external_id="ext-123",
        )
        assert p1.pk != p2.pk

    def test_null_external_id_allows_multiple_places_per_user(self):
        user = baker.make(User)
        p1 = Place.objects.create(user=user, name="Manual 1")
        p2 = Place.objects.create(user=user, name="Manual 2")
        assert p1.external_id is None
        assert p2.external_id is None

    def test_serializers_expose_external_fields_read_only(self):
        user = baker.make(User)
        place = Place.objects.create(
            user=user,
            name="Forno Bom",
            external_source="geoapify",
            external_id="place-42",
        )
        raw_req = APIRequestFactory().get("/api/places/")
        req = Request(raw_req)
        req._user = user

        list_data = PlaceListSerializer(place, context={"request": req}).data
        assert list_data["external_source"] == "geoapify"
        assert list_data["external_id"] == "place-42"

        detail_data = PlaceDetailSerializer(place, context={"request": req}).data
        assert detail_data["external_source"] == "geoapify"
        assert detail_data["external_id"] == "place-42"

        write_ser = PlaceWriteSerializer(
            data={
                "name": "Attempt Spoof",
                "external_source": "spoof",
                "external_id": "spoof-1",
            },
            context={"request": req},
        )
        assert write_ser.is_valid(), write_ser.errors
        created = write_ser.save()
        assert created.external_source is None
        assert created.external_id is None
