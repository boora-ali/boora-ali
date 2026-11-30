import pytest
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import override_settings
from model_bakery import baker
from rest_framework.test import APIClient

from discovery.sources.base import Candidate, PlaceSource, PlaceSourceError
from places.models import Category, Place, PlaceStatus

User = get_user_model()

LOCMEM_CACHE = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "discovery-api-test-cache",
    }
}


@pytest.fixture(autouse=True)
def _discovery_cache_and_budget(settings):
    settings.CACHES = LOCMEM_CACHE
    settings.DISCOVERY_DAILY_CREDIT_BUDGET = 10
    cache.clear()
    yield
    cache.clear()


class StubPlaceSource(PlaceSource):
    source_name = "geoapify"

    def __init__(self, items: list[Candidate] | None = None, fail: bool = False):
        self.items = items or []
        self.fail = fail
        self.last_search_kwargs: dict | None = None
        self.search_history: list[dict] = []
        self.nearby_categories: list[tuple[str, ...]] = []
        self.nearby_calls = 0
        self.search_calls = 0

    def nearby(
        self, lat, lng, radius_m=2000, categories=(), conditions=(), limit=20, offset=0
    ):
        self.nearby_calls += 1
        self.nearby_categories.append(tuple(categories))
        if self.fail:
            raise PlaceSourceError("upstream failed")
        return list(self.items)

    def search_name(self, bbox, text, categories=(), conditions=(), limit=20, offset=0):
        self.search_calls += 1
        self.last_search_kwargs = {
            "bbox": bbox,
            "text": text,
            "categories": categories,
            "conditions": conditions,
        }
        self.search_history.append(self.last_search_kwargs)
        if self.fail:
            raise PlaceSourceError("upstream failed")
        return list(self.items)

    def get_by_id(self, external_id: str) -> Candidate | None:
        for item in self.items:
            if item.external_id == external_id:
                return item
        return None


def _auth_client(user) -> APIClient:
    client = APIClient()
    client.force_authenticate(user=user)
    return client


def _make_candidates() -> list[Candidate]:
    return [
        Candidate(
            external_source="geoapify",
            external_id="g-1",
            name="Churrascaria Norte",
            lat=-3.119,
            lng=-60.021,
            address="Av. Djalma Batista, 100",
            categories=("catering.restaurant.steak_house",),
            cuisine=("steak_house",),
            opening_hours="24/7",
        ),
        Candidate(
            external_source="geoapify",
            external_id="g-2",
            name="Churrascaria Sul",
            lat=-3.120,
            lng=-60.022,
            address="Av. Darcy Vargas, 200",
            categories=("catering.restaurant.barbecue",),
            cuisine=("barbecue",),
            opening_hours="24/7",
        ),
        Candidate(
            external_source="geoapify",
            external_id="g-3",
            name="Açougue Premium",
            lat=-3.121,
            lng=-60.020,
            address="Rua Recife, 300",
            categories=("commercial.food_and_drink.butcher",),
            opening_hours="24/7",
        ),
        Candidate(
            external_source="geoapify",
            external_id="g-vegan",
            name="Verde Manaus",
            lat=-3.118,
            lng=-60.023,
            address="Rua Maceio, 400",
            categories=("catering.restaurant",),
            diet={"vegan": True, "vegetarian": True},
            opening_hours="24/7",
        ),
        Candidate(
            external_source="geoapify",
            external_id="g-outside",
            name="Longe Demais",
            lat=-3.500,
            lng=-60.500,
            address="Fora da area",
            categories=("catering.restaurant",),
            opening_hours="24/7",
        ),
    ]


@pytest.mark.django_db
class TestDiscoveryEndpoint:
    def test_unauthenticated_returns_401(self):
        client = APIClient()
        res = client.get("/api/discovery/?lat=-3.119&lng=-60.021")
        assert res.status_code == 401

    def test_discovery_ok_returns_places_and_bundles(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource(_make_candidates()[:4])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get("/api/discovery/?lat=-3.1191234&lng=-60.0215678")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["friends_supported"] is False
        assert len(body["places"]) == 4
        bundle_keys = {b["key"] for b in body["bundles"]}
        assert "meat" in bundle_keys
        assert "open_now" in bundle_keys

    def test_discovery_resting_when_budget_exhausted(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        with override_settings(DISCOVERY_DAILY_CREDIT_BUDGET=0):
            res = _auth_client(user).get("/api/discovery/?lat=-3.119&lng=-60.021")
        assert res.status_code == 200
        assert res.json()["status"] == "resting"
        assert res.json()["places"] == []
        assert stub.nearby_calls == 0

    def test_discovery_unavailable_when_provider_fails(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource(fail=True)
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get("/api/discovery/?lat=-3.119&lng=-60.021")
        assert res.status_code == 200
        assert res.json()["status"] == "unavailable"
        assert res.json()["places"] == []

    def test_discovery_throttle_returns_429(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource(_make_candidates()[:1])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        with override_settings(
            THROTTLE_EXEMPT_CIDRS=[],
            REST_FRAMEWORK={
                **__import__(
                    "django.conf", fromlist=["settings"]
                ).settings.REST_FRAMEWORK,
                "DEFAULT_THROTTLE_RATES": {
                    "anon": "100/hour",
                    "user": "1000/hour",
                    "auth": "30/minute",
                    "feedback": "5/minute",
                    "share_media": "60/minute",
                    "share_create": "20/minute",
                    "discovery": "1/day",
                    "discovery_search": "120/day",
                },
            },
        ):
            client = _auth_client(user)
            r1 = client.get(
                "/api/discovery/?lat=-3.119&lng=-60.021",
                REMOTE_ADDR="203.0.113.42",
            )
            r2 = client.get(
                "/api/discovery/?lat=-3.119&lng=-60.021",
                REMOTE_ADDR="203.0.113.42",
            )
        assert r1.status_code == 200
        assert r2.status_code == 429


@pytest.mark.django_db
class TestDiscoverySearchEndpoint:
    BBOX = "-3.15,-60.05,-3.10,-60.00"

    def test_diary_first_and_short_input_skips_external(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        Place.objects.create(user=user, name="Bar do Armando")
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(f"/api/discovery/search/?q=ar&bbox={self.BBOX}")
        assert res.status_code == 200
        body = res.json()
        assert len(body["diary"]) == 1
        assert body["diary"][0]["name"] == "Bar do Armando"
        assert body["around"] == []
        assert body["external_status"] == "skipped"
        assert stub.search_calls == 0

    def test_cuisine_term_queries_categories_and_filters_bbox(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(
            f"/api/discovery/search/?q=churrasco&bbox={self.BBOX}"
        )
        assert res.status_code == 200
        body = res.json()
        assert body["external_status"] == "ok"
        category_calls = [c for c in stub.search_history if c["text"] == ""]
        name_calls = [c for c in stub.search_history if c["text"] == "churrasco"]
        assert len(category_calls) == 1
        assert "catering.restaurant.steak_house" in category_calls[0]["categories"]
        # Name match too: OSM often tags a place by name but not by category.
        assert len(name_calls) == 1
        # Same place returned by both queries must not be duplicated.
        ext_ids = [p["external_id"] for p in body["around"]]
        assert len(ext_ids) == len(set(ext_ids))
        # g-outside must be excluded because it lies outside bbox
        ext_ids = [p["external_id"] for p in body["around"]]
        assert "g-outside" not in ext_ids

    def test_diet_term_restricts_to_vegan(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(
            f"/api/discovery/search/?q=vegano&bbox={self.BBOX}"
        )
        assert res.status_code == 200
        body = res.json()
        assert stub.last_search_kwargs["conditions"] == ("vegan",)
        assert [p["external_id"] for p in body["around"]] == ["g-vegan"]

    def test_name_term_queries_by_name(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource(_make_candidates()[:1])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(
            f"/api/discovery/search/?q=forno+bom&bbox={self.BBOX}"
        )
        assert res.status_code == 200
        assert stub.last_search_kwargs["text"] == "forno bom"

    def test_budget_exhausted_keeps_diary_results(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        Place.objects.create(user=user, name="Bar do Armando")
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        with override_settings(DISCOVERY_DAILY_CREDIT_BUDGET=0):
            res = _auth_client(user).get(
                f"/api/discovery/search/?q=armando&bbox={self.BBOX}"
            )
        assert res.status_code == 200
        body = res.json()
        assert len(body["diary"]) == 1
        assert body["around"] == []
        assert body["external_status"] == "resting"


@pytest.mark.django_db
class TestDiscoverySaveEndpoint:
    def test_save_creates_place_maps_category_and_blocks_duplicate(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        other = baker.make(User)
        Category.objects.create(name="Churrascaria")
        stub = StubPlaceSource(_make_candidates()[:1])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        # Populate cache via discovery call
        _auth_client(user).get("/api/discovery/?lat=-3.119&lng=-60.021")

        # Save discovered place
        res = _auth_client(user).post(
            "/api/discovery/save/",
            {"external_source": "geoapify", "external_id": "g-1"},
            format="json",
        )
        assert res.status_code == 201
        body = res.json()
        assert body["created"] is True
        place_data = body["place"]
        assert place_data["status"] == PlaceStatus.WANT_TO_VISIT
        assert place_data["external_source"] == "geoapify"
        assert place_data["external_id"] == "g-1"
        assert place_data["coords_status"] == "resolved"
        assert [c["name"] for c in place_data["categories"]] == ["Churrascaria"]

        # Second save returns existing without duplicate
        res2 = _auth_client(user).post(
            "/api/discovery/save/",
            {"external_source": "geoapify", "external_id": "g-1"},
            format="json",
        )
        assert res2.status_code == 200
        assert res2.json()["created"] is False
        assert res2.json()["place"]["public_id"] == place_data["public_id"]
        assert Place.objects.filter(user=user).count() == 1

        # Other user cannot read this private place
        other_res = _auth_client(other).get(f"/api/places/{place_data['public_id']}/")
        assert other_res.status_code == 404

    def test_save_unmapped_category_succeeds_without_category(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        cand = Candidate(
            external_source="geoapify",
            external_id="g-unmapped",
            name="Mystery Food Spot",
            lat=-3.119,
            lng=-60.021,
            categories=("catering.unknown_type",),
        )
        stub = StubPlaceSource([cand])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).post(
            "/api/discovery/save/",
            {"external_source": "geoapify", "external_id": "g-unmapped"},
            format="json",
        )
        assert res.status_code == 201
        assert res.json()["place"]["categories"] == []


@pytest.mark.django_db
class TestDiscoveryBeyondFood:
    BBOX = "-3.15,-60.05,-3.10,-60.00"

    def _theatre(self) -> Candidate:
        return Candidate(
            external_source="geoapify",
            external_id="g-theatre",
            name="Teatro Amazonas",
            lat=-3.130,
            lng=-60.023,
            address="Largo de Sao Sebastiao",
            categories=("entertainment.culture.theatre", "tourism.sights"),
        )

    def test_area_discovery_queries_food_and_experience_groups(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource([self._theatre()])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get("/api/discovery/?lat=-3.130&lng=-60.023")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert stub.nearby_calls == 2
        all_cats = {c for group in stub.nearby_categories for c in group}
        assert "catering" in all_cats
        assert "entertainment" in all_cats
        assert "tourism.sights" in all_cats
        # Both groups returned the same theatre: deduped to one entry.
        assert [p["external_id"] for p in body["places"]] == ["g-theatre"]

    def test_bbox_discovery_queries_both_groups(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource([self._theatre()])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(f"/api/discovery/?bbox={self.BBOX}")
        assert res.status_code == 200
        groups = [c["categories"] for c in stub.search_history]
        assert len(groups) == 2
        assert any("entertainment" in g for g in groups)
        assert any("catering" in g for g in groups)
        assert [p["external_id"] for p in res.json()["places"]] == ["g-theatre"]

    def test_search_teatro_uses_theatre_category(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource([self._theatre()])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(
            f"/api/discovery/search/?q=teatro&bbox={self.BBOX}"
        )
        assert res.status_code == 200
        category_calls = [c for c in stub.search_history if c["text"] == ""]
        assert category_calls[0]["categories"] == ("entertainment.culture.theatre",)
        assert [p["external_id"] for p in res.json()["around"]] == ["g-theatre"]

    def test_search_by_name_is_not_restricted_to_food(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource([self._theatre()])
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(
            f"/api/discovery/search/?q=teatro amazonas&bbox={self.BBOX}"
        )
        assert res.status_code == 200
        assert stub.last_search_kwargs["text"] == "teatro amazonas"
        # Empty categories => source falls back to the broad default set.
        assert stub.last_search_kwargs["categories"] == ()
        assert [p["external_id"] for p in res.json()["around"]] == ["g-theatre"]


@pytest.mark.django_db
class TestOvertureFirst:
    BBOX = "-3.15,-60.05,-3.10,-60.00"  # ~30 km²
    TINY_BBOX = "-3.131,-60.024,-3.128,-60.021"  # ~0.1 km²

    @staticmethod
    def _overture(gers_id, name, lat=-3.130, lng=-60.023, cats="|catering.restaurant|"):
        from discovery.category_map import normalize_text
        from discovery.models import OverturePlace

        return OverturePlace.objects.create(
            gers_id=gers_id,
            name=name,
            name_normalized=normalize_text(name),
            lat=lat,
            lng=lng,
            categories=cats,
            confidence=0.9,
            release="r1",
        )

    @pytest.fixture
    def budget_calls(self, monkeypatch):
        import discovery.cache as disc_cache

        calls = []
        original = disc_cache.consume_budget
        monkeypatch.setattr(
            disc_cache, "consume_budget", lambda n=1: calls.append(n) or original(n)
        )
        return calls

    def test_rich_overture_area_does_not_call_geoapify_or_budget(
        self, monkeypatch, budget_calls
    ):
        cache.clear()
        user = baker.make(User)
        for i in range(12):
            self._overture(f"ov-{i}", f"Lugar {i}", lat=-3.130 + i * 0.0005)
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(f"/api/discovery/?bbox={self.BBOX}")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert len(body["places"]) == 12
        assert {p["external_source"] for p in body["places"]} == {"overture"}
        assert stub.search_calls == 0 and stub.nearby_calls == 0
        assert budget_calls == []

    def test_poor_overture_area_falls_back_and_dedupes(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        self._overture("ov-teatro", "Teatro Amazonas", cats="|entertainment.culture|")
        stub = StubPlaceSource(
            [
                Candidate(
                    external_source="geoapify",
                    external_id="g-teatro",
                    name="Teatro Amazonas (Manaus)",
                    lat=-3.1301,
                    lng=-60.0231,
                ),
                Candidate(
                    external_source="geoapify",
                    external_id="g-bar",
                    name="Bar do Armando",
                    lat=-3.1310,
                    lng=-60.0240,
                    categories=("catering.bar",),
                ),
            ]
        )
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(f"/api/discovery/?bbox={self.BBOX}")
        ids = sorted(p["external_id"] for p in res.json()["places"])
        assert ids == ["g-bar", "ov-teatro"]
        assert stub.search_calls >= 1

    def test_tiny_viewport_does_not_fall_back(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        self._overture("ov-1", "Casa Monsenhor")
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        res = _auth_client(user).get(f"/api/discovery/?bbox={self.TINY_BBOX}")
        assert [p["external_id"] for p in res.json()["places"]] == ["ov-1"]
        assert stub.search_calls == 0

    def test_search_falls_back_only_when_overture_empty(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        self._overture("ov-teatro", "Teatro Amazonas", cats="|entertainment.culture|")
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)

        hit = _auth_client(user).get(
            f"/api/discovery/search/?q=teatro amazonas&bbox={self.BBOX}"
        )
        assert [p["external_id"] for p in hit.json()["around"]] == ["ov-teatro"]
        assert stub.search_calls == 0

        miss = _auth_client(user).get(
            f"/api/discovery/search/?q=churrascaria norte&bbox={self.BBOX}"
        )
        assert stub.search_calls >= 1
        assert "g-1" in [p["external_id"] for p in miss.json()["around"]]

    def test_save_overture_place_twice_returns_existing(self, monkeypatch):
        cache.clear()
        user = baker.make(User)
        Category.objects.create(name="Teatro")
        self._overture(
            "ov-teatro", "Teatro Amazonas", cats="|entertainment.culture.theatre|"
        )
        monkeypatch.setattr(
            "discovery.services.get_place_source", lambda: StubPlaceSource([])
        )
        payload = {"external_source": "overture", "external_id": "ov-teatro"}

        first = _auth_client(user).post("/api/discovery/save/", payload, format="json")
        assert first.status_code == 201
        place = first.json()["place"]
        assert place["name"] == "Teatro Amazonas"
        assert [c["name"] for c in place["categories"]] == ["Teatro"]

        second = _auth_client(user).post("/api/discovery/save/", payload, format="json")
        assert second.status_code == 200
        assert second.json()["created"] is False
        assert Place.objects.filter(user=user, external_id="ov-teatro").count() == 1


@pytest.mark.django_db
def test_area_discovery_returns_more_than_one_page_of_overture(monkeypatch):
    from discovery.models import OverturePlace
    from discovery.services import AREA_PAGE_SIZE

    cache.clear()
    user = baker.make(User)
    OverturePlace.objects.bulk_create(
        [
            OverturePlace(
                gers_id=f"ov-{i}",
                name=f"Lugar {i}",
                name_normalized=f"lugar {i}",
                lat=-3.130 + (i % 15) * 0.0004,
                lng=-60.023 + (i // 15) * 0.0004,
                categories="|catering.restaurant|",
                confidence=0.9,
                release="r1",
            )
            for i in range(150)
        ]
    )
    monkeypatch.setattr(
        "discovery.services.get_place_source", lambda: StubPlaceSource([])
    )
    res = _auth_client(user).get("/api/discovery/?bbox=-3.15,-60.05,-3.10,-60.00")
    assert AREA_PAGE_SIZE == 200
    assert len(res.json()["places"]) == 150


@pytest.mark.django_db
class TestSemanticSearch:
    BBOX = "-3.15,-60.05,-3.10,-60.00"
    VEC = [0.1] * 384

    @staticmethod
    def _overture(gers_id, name, lat, lng, cats):
        from discovery.category_map import normalize_text
        from discovery.models import OverturePlace

        OverturePlace.objects.create(
            gers_id=gers_id,
            name=name,
            name_normalized=normalize_text(name),
            lat=lat,
            lng=lng,
            categories=cats,
            confidence=0.9,
            release="r1",
        )

    @staticmethod
    def _cand(ext_id, name, lat=-3.1300, lng=-60.0230):
        return Candidate(
            external_source="overture",
            external_id=ext_id,
            name=name,
            lat=lat,
            lng=lng,
            categories=("catering",),
        )

    @pytest.fixture
    def semantic(self, monkeypatch, settings):
        """Embedder + vector search stubs; returns call log."""
        settings.DISCOVERY_SEMANTIC_ENABLED = True
        calls = {"embed": 0, "results": []}

        def fake_embed(text):
            calls["embed"] += 1
            return self.VEC

        monkeypatch.setattr("discovery.services.embed_query", fake_embed)
        monkeypatch.setattr(
            "discovery.sources.overture.OvertureSource.semantic_search",
            lambda self_, bbox, vector, **kw: list(calls["results"]),
        )
        return calls

    def _search(self, user, q):
        res = _auth_client(user).get(f"/api/discovery/search/?q={q}&bbox={self.BBOX}")
        assert res.status_code == 200
        return [p["external_id"] for p in res.json()["around"]]

    def test_dictionary_hits_come_before_semantic_even_if_farther(
        self, monkeypatch, semantic
    ):
        cache.clear()
        user = baker.make(User)
        self._overture(
            "ov-sorv", "Sorveteria Glacial", -3.1390, -60.0230, "|catering.ice_cream|"
        )
        semantic["results"] = [self._cand("ov-near", "Doces da Praça", -3.1300)]
        monkeypatch.setattr(
            "discovery.services.get_place_source", lambda: StubPlaceSource([])
        )
        assert self._search(user, "sorvete") == ["ov-sorv", "ov-near"]

    def test_semantic_hits_added_when_dictionary_misses(self, monkeypatch, semantic):
        cache.clear()
        user = baker.make(User)
        semantic["results"] = [self._cand("ov-acai", "Açaí na Praça")]
        monkeypatch.setattr(
            "discovery.services.get_place_source", lambda: StubPlaceSource([])
        )
        assert self._search(user, "açaí") == ["ov-acai"]

    def test_diet_query_never_calls_embedder(self, monkeypatch, semantic):
        cache.clear()
        user = baker.make(User)
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)
        self._search(user, "vegano")
        assert semantic["embed"] == 0
        assert stub.search_calls >= 1  # Geoapify with diet conditions, as before

    def test_geoapify_still_called_when_only_semantic_hits(self, monkeypatch, semantic):
        cache.clear()
        user = baker.make(User)
        semantic["results"] = [self._cand("ov-sim", "Churrascaria Parecida")]
        stub = StubPlaceSource(_make_candidates())
        monkeypatch.setattr("discovery.services.get_place_source", lambda: stub)
        ids = self._search(user, "churrascaria norte")
        assert stub.search_calls >= 1
        assert ids.index("g-1") < ids.index("ov-sim")

    def test_embedder_unavailable_returns_tier1_only(self, monkeypatch, semantic):
        cache.clear()
        user = baker.make(User)
        self._overture(
            "ov-teatro", "Teatro Amazonas", -3.1300, -60.0230, "|entertainment.culture|"
        )
        monkeypatch.setattr("discovery.services.embed_query", lambda text: None)
        semantic["results"] = [self._cand("never", "Nunca")]
        monkeypatch.setattr(
            "discovery.services.get_place_source", lambda: StubPlaceSource([])
        )
        assert self._search(user, "teatro amazonas") == ["ov-teatro"]

    def test_semantic_duplicates_of_tier1_are_dropped(self, monkeypatch, semantic):
        cache.clear()
        user = baker.make(User)
        self._overture(
            "ov-teatro", "Teatro Amazonas", -3.1300, -60.0230, "|entertainment.culture|"
        )
        semantic["results"] = [
            self._cand("ov-teatro", "Teatro Amazonas"),
            self._cand("ov-other", "Centro Cultural", -3.1310),
        ]
        monkeypatch.setattr(
            "discovery.services.get_place_source", lambda: StubPlaceSource([])
        )
        assert self._search(user, "teatro amazonas") == ["ov-teatro", "ov-other"]

    def test_semantic_off_by_default(self, monkeypatch, settings):
        cache.clear()
        user = baker.make(User)
        settings.DISCOVERY_SEMANTIC_ENABLED = False
        called = []
        monkeypatch.setattr(
            "discovery.services.embed_query", lambda text: called.append(text)
        )
        monkeypatch.setattr(
            "discovery.services.get_place_source", lambda: StubPlaceSource([])
        )
        self._search(user, "açaí")
        assert called == []


@pytest.mark.django_db
def test_semantic_db_error_falls_back_to_tier1(monkeypatch, settings):
    """A pgvector/DB failure in the semantic tier must never turn into a 500."""
    from django.db import DatabaseError

    from discovery.category_map import normalize_text
    from discovery.models import OverturePlace

    cache.clear()
    user = baker.make(User)
    settings.DISCOVERY_SEMANTIC_ENABLED = True
    OverturePlace.objects.create(
        gers_id="ov-teatro",
        name="Teatro Amazonas",
        name_normalized=normalize_text("Teatro Amazonas"),
        lat=-3.13,
        lng=-60.023,
        categories="|entertainment.culture|",
        confidence=0.9,
        release="r1",
    )
    monkeypatch.setattr("discovery.services.embed_query", lambda text: [0.1] * 384)

    def boom(*args, **kwargs):
        raise DatabaseError("canceling statement due to statement timeout")

    monkeypatch.setattr(
        "discovery.sources.overture.OvertureSource._semantic_rows", boom
    )
    monkeypatch.setattr(
        "discovery.services.get_place_source", lambda: StubPlaceSource([])
    )
    res = _auth_client(user).get(
        "/api/discovery/search/?q=teatro amazonas&bbox=-3.15,-60.05,-3.10,-60.00"
    )
    assert res.status_code == 200
    assert [p["external_id"] for p in res.json()["around"]] == ["ov-teatro"]
