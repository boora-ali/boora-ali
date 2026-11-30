import httpx
import pytest

from discovery.sources.base import BBox, PlaceSourceError, PlaceSourceTimeoutError
from discovery.sources.geoapify import GeoapifySource

SAMPLE_GEOAPIFY_PAYLOAD = {
    "type": "FeatureCollection",
    "features": [
        {
            "type": "Feature",
            "properties": {
                "place_id": "geo-001",
                "name": "Churrascaria Rio Negro",
                "lat": -3.1190275,
                "lon": -60.0217314,
                "formatted": "Av. Eduardo Ribeiro, 520, Manaus - AM",
                "categories": [
                    "catering",
                    "catering.restaurant",
                    "catering.restaurant.steak_house",
                ],
                "catering": {
                    "cuisine": "steak_house;brazilian",
                    "diet": {"vegan": False, "vegetarian": False},
                },
                "opening_hours": "Mo-Su 11:30-23:00",
            },
            "geometry": {"type": "Point", "coordinates": [-60.0217314, -3.1190275]},
        },
        {
            "type": "Feature",
            "properties": {
                "place_id": "geo-unnamed",
                "name": "",
                "lat": -3.12,
                "lon": -60.02,
                "categories": ["catering.cafe"],
            },
        },
    ],
}


def test_geoapify_nearby_rounds_coordinates_and_normalizes():
    captured_requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured_requests.append(request)
        return httpx.Response(200, json=SAMPLE_GEOAPIFY_PAYLOAD)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    source = GeoapifySource(api_key="test-key", client=client)

    results = source.nearby(
        lat=-3.1190275, lng=-60.0217314, radius_m=2000, limit=50, offset=20
    )

    assert len(results) == 1
    cand = results[0]
    assert cand.external_source == "geoapify"
    assert cand.external_id == "geo-001"
    assert cand.name == "Churrascaria Rio Negro"
    assert cand.cuisine == ("steak_house", "brazilian")
    assert cand.opening_hours == "Mo-Su 11:30-23:00"

    assert len(captured_requests) == 1
    params = dict(captured_requests[0].url.params)
    # Must be rounded to 3 decimal places
    assert params["filter"] == "circle:-60.022,-3.119,2000"
    assert params["bias"] == "proximity:-60.022,-3.119"
    # Pagination capped at 20 per Geoapify credit unit
    assert params["limit"] == "20"
    assert params["offset"] == "20"


def test_geoapify_search_name_rounds_bbox():
    captured_requests: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        captured_requests.append(request)
        return httpx.Response(200, json=SAMPLE_GEOAPIFY_PAYLOAD)

    client = httpx.Client(transport=httpx.MockTransport(handler))
    source = GeoapifySource(api_key="test-key", client=client)

    bbox = BBox(south=-3.151234, west=-60.056789, north=-3.101234, east=-60.001234)
    results = source.search_name(bbox=bbox, text="Rio Negro", conditions=("vegan",))

    assert len(results) == 1
    params = dict(captured_requests[0].url.params)
    assert params["filter"] == "rect:-60.057,-3.151,-60.001,-3.101"
    assert params["name"] == "Rio Negro"
    assert params["conditions"] == "vegan"


def test_geoapify_timeout_maps_to_timeout_error():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out")

    client = httpx.Client(transport=httpx.MockTransport(handler))
    source = GeoapifySource(api_key="test-key", client=client)

    with pytest.raises(PlaceSourceTimeoutError):
        source.nearby(-3.119, -60.021)


def test_geoapify_http_error_maps_to_source_error():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, text="service unavailable")

    client = httpx.Client(transport=httpx.MockTransport(handler))
    source = GeoapifySource(api_key="test-key", client=client)

    with pytest.raises(PlaceSourceError):
        source.nearby(-3.119, -60.021)
