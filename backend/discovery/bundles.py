from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from discovery.category_map import (
    candidate_matches_cuisine,
    is_meat_candidate,
    is_vegan_or_vegetarian,
    map_candidate_to_boora_categories,
    normalize_text,
)
from discovery.opening_hours import is_open_now
from discovery.ranking import (
    CommunitySignal,
    SocialSignal,
    candidate_taste_raw_weight,
    has_follow_support,
)
from discovery.sources.base import Candidate
from discovery.taste import TasteProfile

MIN_BUNDLE_SIZE = 3


@dataclass(frozen=True)
class ScoredCandidate:
    candidate: Candidate
    score: float
    distance_m: int
    in_diary: bool
    diary_place_public_id: str | None
    is_open: bool | None
    mapped_categories: tuple[str, ...]
    community: CommunitySignal | None = None
    social: SocialSignal | None = None


@dataclass(frozen=True)
class Bundle:
    key: str
    title: str
    params: dict[str, Any] = field(default_factory=dict)
    place_ids: tuple[str, ...] = field(default_factory=tuple)
    avg_score: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        return {
            "key": self.key,
            "title": self.title,
            "params": dict(self.params),
            "place_ids": list(self.place_ids),
        }


def apply_label_filters(
    items: list[ScoredCandidate],
    labels: list[str],
    profile: TasteProfile,
    now: datetime | None = None,
) -> list[ScoredCandidate]:
    """Filter scored candidates by active label chips."""
    if not labels:
        return items

    result = list(items)
    for raw_label in labels:
        label = raw_label.strip().lower()
        if not label:
            continue
        if label in ("vegan", "vegetarian"):
            result = [sc for sc in result if is_vegan_or_vegetarian(sc.candidate)]
        elif label == "open_now":
            result = [
                sc
                for sc in result
                if (
                    sc.is_open
                    if now is None
                    else is_open_now(sc.candidate.opening_hours, now=now)
                )
                is True
            ]
        elif label == "friends":
            if has_follow_support():
                result = [
                    sc
                    for sc in result
                    if sc.social is not None and sc.social.friends_count > 0
                ]
            else:
                result = []
        elif label == "your_kind":
            result = [
                sc
                for sc in result
                if candidate_taste_raw_weight(sc.candidate, profile) > 0
            ]
        elif label.startswith("cuisine:"):
            slug = label.split(":", 1)[1].strip()
            if slug:
                result = [
                    sc for sc in result if candidate_matches_cuisine(sc.candidate, slug)
                ]
    return result


def _make_bundle(
    key: str,
    title: str,
    items: list[ScoredCandidate],
    params: dict[str, Any] | None = None,
) -> Bundle | None:
    if len(items) < MIN_BUNDLE_SIZE:
        return None
    ordered = sorted(items, key=lambda s: s.score, reverse=True)
    avg = sum(s.score for s in ordered) / len(ordered)
    return Bundle(
        key=key,
        title=title,
        params=params or {},
        place_ids=tuple(s.candidate.external_id for s in ordered),
        avg_score=round(avg, 4),
    )


def build_bundles(
    scored_items: list[ScoredCandidate],
    profile: TasteProfile,
) -> list[Bundle]:
    """Group unsaved scored candidates into themed bundles (>=3 each), ordered by avg score."""
    unsaved = [sc for sc in scored_items if not sc.in_diary]
    if len(unsaved) < MIN_BUNDLE_SIZE:
        return []

    bundles: list[Bundle] = []

    def _try_add(b: Bundle | None) -> None:
        if b is not None:
            bundles.append(b)

    # Generic bundles available for both cold-start and active users
    open_items = [sc for sc in unsaved if sc.is_open is True]
    _try_add(_make_bundle("open_now", "Open now", open_items))

    meat_items = [sc for sc in unsaved if is_meat_candidate(sc.candidate)]
    _try_add(_make_bundle("meat", "Meat", meat_items))

    if not profile.has_visits:
        # Cold-start: generic bundles only
        most_saved = sorted(
            [
                sc
                for sc in unsaved
                if sc.community is not None and sc.community.save_count > 0
            ],
            key=lambda s: (s.community.save_count if s.community else 0, s.score),
            reverse=True,
        )
        _try_add(_make_bundle("most_saved", "Most saved in Boora Ali", most_saved))
    else:
        # Personalized bundles
        your_kind = [
            sc
            for sc in unsaved
            if candidate_taste_raw_weight(sc.candidate, profile) > 0
        ]
        _try_add(_make_bundle("your_kind", "Your kind of place", your_kind))

        if profile.top_place_name and profile.top_place_categories:
            top_cats = set(profile.top_place_categories)
            because_items = [
                sc
                for sc in unsaved
                if any(
                    normalize_text(c) in top_cats
                    for c in map_candidate_to_boora_categories(sc.candidate)
                )
            ]
            _try_add(
                _make_bundle(
                    "because_you_liked",
                    f"Because you liked {profile.top_place_name}",
                    because_items,
                    params={"place_name": profile.top_place_name},
                )
            )

        if has_follow_support():
            friends_items = [
                sc
                for sc in unsaved
                if sc.social is not None and sc.social.friends_count > 0
            ]
            _try_add(
                _make_bundle(
                    "friends_been_here", "Friends have been here", friends_items
                )
            )

        diff_items = []
        for sc in unsaved:
            cand_cats = {
                normalize_text(c)
                for c in map_candidate_to_boora_categories(sc.candidate)
            }
            if cand_cats and not (cand_cats & profile.visited_categories):
                diff_items.append(sc)
        _try_add(_make_bundle("something_different", "Something different", diff_items))

    bundles.sort(key=lambda b: b.avg_score, reverse=True)
    return bundles
