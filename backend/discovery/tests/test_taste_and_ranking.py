from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from django.utils import timezone
from model_bakery import baker

from discovery.dedupe import find_already_in_diary
from discovery.ranking import (
    CommunitySignal,
    ScoringContext,
    get_community_signals,
    get_social_signals,
    has_follow_support,
    score,
)
from discovery.sources.base import Candidate
from discovery.taste import TasteProfile, get_taste_profile, taste_cache_key
from places.models import (
    Category,
    CoordsStatus,
    Place,
    PlaceCategory,
    PlaceStatus,
    Visit,
    VisitItem,
)

User = get_user_model()

LOCMEM_CACHE = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "discovery-taste-test-cache",
    }
}


@pytest.mark.django_db
@override_settings(CACHES=LOCMEM_CACHE)
def test_taste_profile_signals_and_cache_invalidation():
    cache.clear()
    user = baker.make(User)
    cat_steak = Category.objects.create(name="Churrascaria")
    cat_sushi = Category.objects.create(name="Japonesa")

    fav_place = Place.objects.create(
        user=user, name="Boi Dourado", status=PlaceStatus.FAVORITE
    )
    PlaceCategory.objects.create(place=fav_place, category=cat_steak)
    v1 = Visit.objects.create(
        place=fav_place, visited_at=timezone.now(), overall_rating=Decimal("9.0")
    )
    v2 = Visit.objects.create(
        place=fav_place, visited_at=timezone.now(), overall_rating=Decimal("9.0")
    )
    VisitItem.objects.create(visit=v1, name="Picanha", price=Decimal("120.00"))
    VisitItem.objects.create(visit=v2, name="Costela", price=Decimal("80.00"))

    bad_place = Place.objects.create(
        user=user, name="Sushi Ruim", status=PlaceStatus.WOULD_NOT_RETURN
    )
    PlaceCategory.objects.create(place=bad_place, category=cat_sushi)

    profile = get_taste_profile(user.id)
    assert profile.has_visits is True
    assert profile.category_weights["churrascaria"] > 1.0
    assert profile.category_weights["japonesa"] < 0
    assert profile.top_place_name == "Boi Dourado"
    assert profile.median_visit_price == 100.0
    assert cache.get(taste_cache_key(user.id)) is not None

    # Saving a place invalidates the cached taste profile
    Place.objects.create(user=user, name="Novo Lugar")
    assert cache.get(taste_cache_key(user.id)) is None


@pytest.mark.django_db
def test_community_rating_threshold_and_social_signal():
    u1, u2, u3 = baker.make(User), baker.make(User), baker.make(User)
    for u, rating in ((u1, "8.0"), (u2, "9.0")):
        p = Place.objects.create(
            user=u,
            name="Spot",
            external_source="geoapify",
            external_id="ext-threshold",
        )
        Visit.objects.create(
            place=p, visited_at=timezone.now(), overall_rating=Decimal(rating)
        )

    # Only 2 distinct raters -> community rating must be None
    signals_two = get_community_signals([("geoapify", "ext-threshold")])
    assert signals_two[("geoapify", "ext-threshold")].avg_rating is None
    assert signals_two[("geoapify", "ext-threshold")].rater_count == 0
    assert signals_two[("geoapify", "ext-threshold")].save_count == 2

    # Add 3rd distinct rater -> threshold met, anonymous aggregate returned
    p3 = Place.objects.create(
        user=u3,
        name="Spot",
        external_source="geoapify",
        external_id="ext-threshold",
    )
    Visit.objects.create(
        place=p3, visited_at=timezone.now(), overall_rating=Decimal("10.0")
    )
    signals_three = get_community_signals([("geoapify", "ext-threshold")])
    sig = signals_three[("geoapify", "ext-threshold")]
    assert sig.avg_rating == 9.0
    assert sig.rater_count == 3
    assert sig.save_count == 3

    # No follow model exists -> social signal is empty / unsupported
    assert has_follow_support() is False
    assert get_social_signals(u1.id, [("geoapify", "ext-threshold")]) == {}


def test_score_ranking_scenarios():
    profile = TasteProfile(
        category_weights={"churrascaria": 1.5, "japonesa": -0.8},
        visited_categories=frozenset({"churrascaria", "japonesa"}),
        has_visits=True,
    )
    ctx = ScoringContext(origin_lat=-3.119, origin_lng=-60.021, radius_m=2000.0)

    steak = Candidate(
        external_source="geoapify",
        external_id="1",
        name="Churrasco Top",
        lat=-3.1195,
        lng=-60.0215,
        categories=("catering.restaurant.steak_house",),
    )
    neutral_cafe = Candidate(
        external_source="geoapify",
        external_id="2",
        name="Cafe Neutro",
        lat=-3.1195,
        lng=-60.0215,
        categories=("catering.cafe",),
    )
    sushi = Candidate(
        external_source="geoapify",
        external_id="3",
        name="Sushi Bar",
        lat=-3.1195,
        lng=-60.0215,
        categories=("catering.restaurant.sushi",),
    )

    s_steak = score(steak, profile, ctx)
    s_cafe = score(neutral_cafe, profile, ctx)
    s_sushi = score(sushi, profile, ctx)

    assert s_steak > s_cafe > s_sushi
    # Missing rating still produces a positive score
    assert s_cafe > 0

    # Community rating boosts score
    ctx_rated = ScoringContext(
        origin_lat=-3.119,
        origin_lng=-60.021,
        radius_m=2000.0,
        community=CommunitySignal(avg_rating=9.0, rater_count=5, save_count=5),
    )
    assert score(neutral_cafe, profile, ctx_rated) > s_cafe


@pytest.mark.django_db
def test_already_in_diary_detection():
    user = baker.make(User)
    linked = Place.objects.create(
        user=user,
        name="Linked Spot",
        external_source="geoapify",
        external_id="ext-linked",
    )
    legacy = Place.objects.create(
        user=user,
        name="Bar do Armando",
        latitude=Decimal("-3.1300000"),
        longitude=Decimal("-60.0200000"),
        coords_status=CoordsStatus.RESOLVED,
    )

    c_linked = Candidate(
        external_source="geoapify",
        external_id="ext-linked",
        name="Different Name",
        lat=-3.10,
        lng=-60.00,
    )
    c_legacy_near = Candidate(
        external_source="geoapify",
        external_id="ext-armando",
        name="Bar do Armando Centro",
        lat=-3.1301,  # ~11 meters away
        lng=-60.0200,
    )
    c_far = Candidate(
        external_source="geoapify",
        external_id="ext-far",
        name="Bar do Armando",
        lat=-3.1400,  # ~1.1 km away
        lng=-60.0200,
    )

    matched = find_already_in_diary(user.id, [c_linked, c_legacy_near, c_far])
    assert matched[("geoapify", "ext-linked")] == str(linked.public_id)
    assert matched[("geoapify", "ext-armando")] == str(legacy.public_id)
    assert ("geoapify", "ext-far") not in matched
