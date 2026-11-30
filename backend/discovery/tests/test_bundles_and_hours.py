from datetime import datetime
from zoneinfo import ZoneInfo

from discovery.bundles import ScoredCandidate, apply_label_filters, build_bundles
from discovery.opening_hours import is_open_now
from discovery.ranking import CommunitySignal
from discovery.sources.base import Candidate
from discovery.taste import TasteProfile

MANAUS = ZoneInfo("America/Manaus")


def _sc(
    ext_id: str,
    name: str,
    categories: tuple[str, ...],
    score_val: float = 0.7,
    in_diary: bool = False,
    is_open: bool | None = True,
    vegan: bool = False,
    save_count: int = 0,
    opening_hours: str | None = "Mo-Su 10:00-22:00",
) -> ScoredCandidate:
    cand = Candidate(
        external_source="geoapify",
        external_id=ext_id,
        name=name,
        lat=-3.119,
        lng=-60.021,
        categories=categories,
        diet={"vegan": vegan, "vegetarian": vegan},
        opening_hours=opening_hours,
    )
    return ScoredCandidate(
        candidate=cand,
        score=score_val,
        distance_m=300,
        in_diary=in_diary,
        diary_place_public_id="pid-1" if in_diary else None,
        is_open=is_open,
        mapped_categories=(),
        community=CommunitySignal(
            avg_rating=None, rater_count=0, save_count=save_count
        ),
    )


def test_opening_hours_evaluation_manaus_tz():
    # Monday 14:00 Manaus
    mon_14 = datetime(2026, 6, 1, 14, 0, tzinfo=MANAUS)
    assert is_open_now("Mo-Fr 11:00-22:00", now=mon_14) is True
    assert is_open_now("Mo-Fr 18:00-23:00", now=mon_14) is False
    assert is_open_now("24/7", now=mon_14) is True
    assert is_open_now("Mo off; Tu-Su 11:00-22:00", now=mon_14) is False
    assert is_open_now(None, now=mon_14) is None
    assert is_open_now("by appointment", now=mon_14) is None

    # Overnight window: Tuesday 01:00 Manaus should be open for "Mo 18:00-02:00"
    tue_01 = datetime(2026, 6, 2, 1, 0, tzinfo=MANAUS)
    assert is_open_now("Mo 18:00-02:00", now=tue_01) is True
    assert is_open_now("Mo 18:00-00:30", now=tue_01) is False


def test_label_filters_vegan_and_open_now_unknown_hidden():
    profile = TasteProfile(has_visits=True, category_weights={"pizzaria": 1.0})
    items = [
        _sc("1", "Vegan Open", ("catering.restaurant",), vegan=True, is_open=True),
        _sc(
            "2",
            "Vegan Unknown",
            ("catering.restaurant",),
            vegan=True,
            is_open=None,
            opening_hours=None,
        ),
        _sc(
            "3", "Pizza Open", ("catering.restaurant.pizza",), vegan=False, is_open=True
        ),
    ]

    vegan_only = apply_label_filters(items, ["vegan"], profile)
    assert [i.candidate.external_id for i in vegan_only] == ["1", "2"]

    open_only = apply_label_filters(items, ["open_now"], profile)
    assert [i.candidate.external_id for i in open_only] == ["1", "3"]

    pizza_only = apply_label_filters(items, ["cuisine:pizza"], profile)
    assert [i.candidate.external_id for i in pizza_only] == ["3"]


def test_bundles_personalized_min3_saved_excluded_and_ordered():
    profile = TasteProfile(
        category_weights={"pizzaria": 1.4},
        visited_categories=frozenset({"pizzaria"}),
        top_place_name="Forno Bom",
        top_place_categories=("pizzaria",),
        has_visits=True,
    )

    items = [
        # 3 unsaved pizzas (high score) + 1 saved pizza (must be excluded)
        _sc("p1", "Pizza 1", ("catering.restaurant.pizza",), score_val=0.92),
        _sc("p2", "Pizza 2", ("catering.restaurant.pizza",), score_val=0.88),
        _sc("p3", "Pizza 3", ("catering.restaurant.pizza",), score_val=0.85),
        _sc(
            "p4",
            "Pizza Saved",
            ("catering.restaurant.pizza",),
            score_val=0.99,
            in_diary=True,
        ),
        # 3 meat places (unvisited -> also qualifies for something_different)
        _sc(
            "m1",
            "Steak 1",
            ("catering.restaurant.steak_house",),
            score_val=0.60,
            is_open=False,
        ),
        _sc(
            "m2",
            "BBQ 2",
            ("catering.restaurant.barbecue",),
            score_val=0.58,
            is_open=False,
        ),
        _sc(
            "m3",
            "Butcher 3",
            ("commercial.food_and_drink.butcher",),
            score_val=0.55,
            is_open=False,
        ),
    ]

    bundles = build_bundles(items, profile)
    keys = [b.key for b in bundles]

    assert "your_kind" in keys
    assert "because_you_liked" in keys
    assert "open_now" in keys
    assert "meat" in keys
    assert "something_different" in keys
    assert "friends_been_here" not in keys

    # Saved place p4 must not appear in any bundle
    for b in bundles:
        assert "p4" not in b.place_ids
        assert len(b.place_ids) >= 3

    # "Because you liked Forno Bom" names the source
    because = next(b for b in bundles if b.key == "because_you_liked")
    assert "Forno Bom" in because.title
    assert because.params["place_name"] == "Forno Bom"

    # Something different excludes visited category "pizzaria"
    diff = next(b for b in bundles if b.key == "something_different")
    assert set(diff.place_ids) == {"m1", "m2", "m3"}

    # Bundles ordered by avg_score descending
    scores = [b.avg_score for b in bundles]
    assert scores == sorted(scores, reverse=True)


def test_bundles_cold_start_hides_taste_bundles_and_shows_generic():
    cold_profile = TasteProfile(has_visits=False)
    items = [
        _sc(
            "m1",
            "Steak 1",
            ("catering.restaurant.steak_house",),
            score_val=0.7,
            is_open=True,
            save_count=4,
        ),
        _sc(
            "m2",
            "BBQ 2",
            ("catering.restaurant.barbecue",),
            score_val=0.6,
            is_open=True,
            save_count=3,
        ),
        _sc(
            "m3",
            "Butcher 3",
            ("commercial.food_and_drink.butcher",),
            score_val=0.5,
            is_open=True,
            save_count=2,
        ),
    ]

    bundles = build_bundles(items, cold_profile)
    keys = {b.key for b in bundles}
    assert keys == {"open_now", "meat", "most_saved"}


def test_bundles_min_3_rule_hides_small_bundles():
    profile = TasteProfile(has_visits=False)
    items = [
        _sc("m1", "Steak 1", ("catering.restaurant.steak_house",), is_open=True),
        _sc("m2", "Steak 2", ("catering.restaurant.steak_house",), is_open=True),
    ]
    assert build_bundles(items, profile) == []
