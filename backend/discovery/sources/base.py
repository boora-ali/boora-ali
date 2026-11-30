import math
from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass, field
from typing import Any


class PlaceSourceError(Exception):
    """Raised when an external place provider fails."""


class PlaceSourceTimeoutError(PlaceSourceError):
    """Raised when an external place provider times out."""


@dataclass(frozen=True)
class BBox:
    south: float
    west: float
    north: float
    east: float

    def rounded(self, decimals: int = 3) -> "BBox":
        """Snap to a coarse grid, rounding *outward* so the viewport is never
        shrunk (nearest-rounding can collapse a small high-zoom bbox to zero
        area and drop everything on screen)."""
        factor = 10**decimals

        def snap(value: float, fn) -> float:
            # Pre-round to absorb float noise (e.g. -3.131 * 1000 = -3131.0000001).
            return fn(round(value * factor, 6)) / factor

        return BBox(
            south=snap(self.south, math.floor),
            west=snap(self.west, math.floor),
            north=snap(self.north, math.ceil),
            east=snap(self.east, math.ceil),
        )

    def contains(self, lat: float, lng: float) -> bool:
        return self.south <= lat <= self.north and self.west <= lng <= self.east


@dataclass(frozen=True)
class Candidate:
    external_source: str
    external_id: str
    name: str
    lat: float
    lng: float
    address: str = ""
    categories: tuple[str, ...] = field(default_factory=tuple)
    cuisine: tuple[str, ...] = field(default_factory=tuple)
    diet: dict[str, bool] = field(default_factory=dict)
    opening_hours: str | None = None
    raw_category: str = ""

    def to_dict(self) -> dict[str, Any]:
        data = asdict(self)
        data["categories"] = list(self.categories)
        data["cuisine"] = list(self.cuisine)
        return data

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "Candidate":
        return cls(
            external_source=data["external_source"],
            external_id=data["external_id"],
            name=data["name"],
            lat=float(data["lat"]),
            lng=float(data["lng"]),
            address=data.get("address", ""),
            categories=tuple(data.get("categories") or ()),
            cuisine=tuple(data.get("cuisine") or ()),
            diet=dict(data.get("diet") or {}),
            opening_hours=data.get("opening_hours"),
            raw_category=data.get("raw_category", ""),
        )


class PlaceSource(ABC):
    source_name: str = ""

    @abstractmethod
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
        """Return nearby food candidates around (lat, lng) within radius_m."""

    @abstractmethod
    def search_name(
        self,
        bbox: BBox,
        text: str,
        categories: tuple[str, ...] = (),
        conditions: tuple[str, ...] = (),
        limit: int = 20,
        offset: int = 0,
    ) -> list[Candidate]:
        """Search candidates by name or category/conditions inside bbox."""

    def get_by_id(self, external_id: str) -> Candidate | None:
        """Fetch a single candidate by provider id (optional)."""
        return None
