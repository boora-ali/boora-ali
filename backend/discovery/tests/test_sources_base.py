from discovery.sources.base import BBox, Candidate, PlaceSource


class FakePlaceSource(PlaceSource):
    source_name = "fake"

    def __init__(self, items: list[Candidate]):
        self.items = items

    def nearby(
        self,
        lat: float,
        lng: float,
        radius_m: int = 2000,
        categories: tuple[str, ...] = (),
        conditions: tuple[str, ...] = (),
        limit: int = 20,
        offset: int = 0,
    ) -> list[Candidate]:
        return self.items[offset : offset + limit]

    def search_name(
        self,
        bbox: BBox,
        text: str,
        categories: tuple[str, ...] = (),
        conditions: tuple[str, ...] = (),
        limit: int = 20,
        offset: int = 0,
    ) -> list[Candidate]:
        q = text.lower()
        matches = [
            c
            for c in self.items
            if bbox.contains(c.lat, c.lng) and (not q or q in c.name.lower())
        ]
        return matches[offset : offset + limit]


def test_fake_source_and_candidate_roundtrip():
    cand = Candidate(
        external_source="fake",
        external_id="f-1",
        name="Churrascaria Gaucha",
        lat=-3.119,
        lng=-60.021,
        address="Av. Constantino Nery, 100",
        categories=("catering.restaurant.steak_house",),
        cuisine=("steak_house",),
        diet={"vegan": False, "vegetarian": False},
        opening_hours="Mo-Su 11:00-23:00",
        raw_category="catering.restaurant.steak_house",
    )
    assert Candidate.from_dict(cand.to_dict()) == cand

    source = FakePlaceSource([cand])
    assert source.nearby(-3.119, -60.021) == [cand]
    bbox = BBox(south=-3.2, west=-60.1, north=-3.0, east=-59.9)
    assert source.search_name(bbox, "gaucha") == [cand]
    assert source.search_name(bbox, "sushi") == []


def test_bbox_rounded_expands_outward_and_never_collapses():
    # Small viewport (~150 m) at high zoom, edges that round "inward".
    bbox = BBox(south=-3.13045, west=-60.02345, north=-3.12955, east=-60.02255)
    coarse = bbox.rounded(3)

    assert coarse == BBox(south=-3.131, west=-60.024, north=-3.129, east=-60.022)
    assert coarse.south < coarse.north
    assert coarse.west < coarse.east
    # Every point of the original viewport stays inside the coarse bbox.
    assert coarse.contains(bbox.south, bbox.west)
    assert coarse.contains(bbox.north, bbox.east)


def test_bbox_rounded_is_idempotent():
    bbox = BBox(south=-3.131, west=-60.024, north=-3.129, east=-60.022)
    assert bbox.rounded(3) == bbox
    assert bbox.rounded(3).rounded(3) == bbox.rounded(3)
