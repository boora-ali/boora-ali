import logging

from django.core.cache import cache
from django.test import override_settings

from discovery.cache import (
    area_cache_key,
    fetch_nearby_cached,
    fetch_search_cached,
    get_cached_candidate,
    search_cache_key,
)
from discovery.privacy import (
    DiscoveryPrivacyLogFilter,
    DiscoveryPrivacySpanProcessor,
)
from discovery.sources.base import BBox, Candidate, PlaceSource

LOCMEM_CACHE = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "discovery-test-cache",
    }
}


class CountingSource(PlaceSource):
    source_name = "geoapify"

    def __init__(self, items: list[Candidate]):
        self.items = items
        self.nearby_calls = 0
        self.search_calls = 0

    def nearby(
        self, lat, lng, radius_m=2000, categories=(), conditions=(), limit=20, offset=0
    ):
        self.nearby_calls += 1
        return list(self.items)

    def search_name(self, bbox, text, categories=(), conditions=(), limit=20, offset=0):
        self.search_calls += 1
        return list(self.items)


def _sample_candidate(ext_id: str = "c-1") -> Candidate:
    return Candidate(
        external_source="geoapify",
        external_id=ext_id,
        name="Pizzaria Manaus",
        lat=-3.119,
        lng=-60.021,
        categories=("catering.restaurant.pizza",),
    )


@override_settings(CACHES=LOCMEM_CACHE, DISCOVERY_DAILY_CREDIT_BUDGET=10)
def test_area_cache_reuses_same_geohash6_cell_without_user_id():
    cache.clear()
    source = CountingSource([_sample_candidate()])

    key = area_cache_key(-3.11901, -60.02101)
    assert "user" not in key
    assert key.startswith("disc:v1:")

    r1 = fetch_nearby_cached(source, -3.11901, -60.02101)
    r2 = fetch_nearby_cached(source, -3.11902, -60.02102)

    assert r1.status == "ok" and not r1.from_cache
    assert r2.status == "ok" and r2.from_cache
    assert source.nearby_calls == 1
    assert get_cached_candidate("geoapify", "c-1") is not None


@override_settings(CACHES=LOCMEM_CACHE, DISCOVERY_DAILY_CREDIT_BUDGET=10)
def test_search_cache_reuses_same_bbox_and_query():
    cache.clear()
    source = CountingSource([_sample_candidate()])
    bbox = BBox(south=-3.15, west=-60.05, north=-3.10, east=-60.00)

    key = search_cache_key(bbox, "Pizza")
    assert "user" not in key
    assert key.startswith("disc:s:v1:")

    r1 = fetch_search_cached(source, bbox, "Pizza")
    r2 = fetch_search_cached(source, bbox, "  pizza ")

    assert r1.status == "ok" and not r1.from_cache
    assert r2.status == "ok" and r2.from_cache
    assert source.search_calls == 1


@override_settings(CACHES=LOCMEM_CACHE, DISCOVERY_DAILY_CREDIT_BUDGET=2)
def test_daily_budget_exhaustion_returns_resting_without_calling_source():
    cache.clear()
    source = CountingSource([_sample_candidate()])

    # Use 3 distinct geohash cells so cache misses each time
    r1 = fetch_nearby_cached(source, -3.10, -60.00)
    r2 = fetch_nearby_cached(source, -3.20, -60.10)
    r3 = fetch_nearby_cached(source, -3.30, -60.20)

    assert r1.status == "ok"
    assert r2.status == "ok"
    assert r3.status == "resting"
    assert r3.candidates == []
    assert source.nearby_calls == 2


def test_privacy_log_filter_and_span_processor_strip_coordinates(caplog):
    logger = logging.getLogger("discovery.privacy.test")
    privacy_filter = DiscoveryPrivacyLogFilter()
    logger.addFilter(privacy_filter)
    try:
        with caplog.at_level(logging.INFO, logger="discovery.privacy.test"):
            logger.info(
                "GET /api/discovery/?lat=-3.1190275&lng=-60.0217314&q=churrasco"
            )
            logger.info("params lat=-3.119 lng=-60.021 bbox=-3.2,-60.1,-3.0,-59.9")
    finally:
        logger.removeFilter(privacy_filter)

    joined_logs = " ".join(r.getMessage() for r in caplog.records)
    assert "-3.1190275" not in joined_logs
    assert "-60.0217314" not in joined_logs
    assert "-3.119" not in joined_logs
    assert "-60.021" not in joined_logs
    assert "churrasco" not in joined_logs

    class FakeSpan:
        def __init__(self, attrs):
            self._attributes = dict(attrs)

        @property
        def attributes(self):
            return self._attributes

    span = FakeSpan(
        {
            "http.target": "/api/discovery/?lat=-3.1190275&lng=-60.0217314",
            "url.full": "https://boora.ali/api/discovery/search/?bbox=-3.2,-60.1,-3.0,-59.9&q=pizza",
            "url.query": "lat=-3.1190275&lng=-60.0217314",
            "http.method": "GET",
        }
    )
    processor = DiscoveryPrivacySpanProcessor()
    processor.on_end(span)

    assert span.attributes["http.target"] == "/api/discovery/"
    assert span.attributes["url.full"] == "https://boora.ali/api/discovery/search/"
    assert "url.query" not in span.attributes
    assert "-3.1190275" not in str(span.attributes)
    assert "-60.0217314" not in str(span.attributes)
    assert "pizza" not in str(span.attributes)
