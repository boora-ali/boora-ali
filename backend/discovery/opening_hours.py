import re
from datetime import datetime
from zoneinfo import ZoneInfo

MANAUS_TZ = ZoneInfo("America/Manaus")

_DAY_INDEX = {
    "mo": 0,
    "tu": 1,
    "we": 2,
    "th": 3,
    "fr": 4,
    "sa": 5,
    "su": 6,
}

_TIME_RANGE_RE = re.compile(r"^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$")


def _expand_days(day_spec: str) -> set[int] | None:
    days: set[int] = set()
    for part in day_spec.split(","):
        part = part.strip().lower()
        if not part:
            continue
        if "-" in part:
            bounds = part.split("-", 1)
            start = _DAY_INDEX.get(bounds[0].strip())
            end = _DAY_INDEX.get(bounds[1].strip())
            if start is None or end is None:
                return None
            idx = start
            while True:
                days.add(idx)
                if idx == end:
                    break
                idx = (idx + 1) % 7
        else:
            d = _DAY_INDEX.get(part)
            if d is None:
                return None
            days.add(d)
    return days or None


def _parse_minutes(hour_str: str, min_str: str) -> int | None:
    h, m = int(hour_str), int(min_str)
    if m < 0 or m > 59 or h < 0 or h > 24:
        return None
    if h == 24 and m > 0:
        return None
    return h * 60 + m


def is_open_now(
    opening_hours: str | None,
    now: datetime | None = None,
) -> bool | None:
    """Evaluate a subset of OSM opening_hours in America/Manaus timezone.

    Returns True if open, False if closed, or None if unknown/unparseable.
    """
    if not opening_hours or not opening_hours.strip():
        return None

    raw = opening_hours.strip()
    lower = raw.lower()
    if lower == "24/7":
        return True
    if lower in ("off", "closed"):
        return False

    current = now.astimezone(MANAUS_TZ) if now is not None else datetime.now(MANAUS_TZ)
    cur_day = current.weekday()
    prev_day = (cur_day - 1) % 7
    cur_min = current.hour * 60 + current.minute

    parsed_any_rule = False
    matched_open = False
    explicit_off = False

    for segment in raw.split(";"):
        seg = segment.strip()
        if not seg:
            continue

        tokens = seg.split()
        if not tokens:
            continue

        # Check if first token is a day selector or directly a time range
        day_set = _expand_days(tokens[0])
        if day_set is not None:
            rest = " ".join(tokens[1:]).strip()
        else:
            day_set = set(range(7))
            rest = seg

        if not rest:
            continue

        if rest.lower() in ("off", "closed"):
            parsed_any_rule = True
            if cur_day in day_set:
                explicit_off = True
                matched_open = False
            continue

        for time_part in rest.split(","):
            m = _TIME_RANGE_RE.match(time_part.strip())
            if not m:
                continue
            start_min = _parse_minutes(m.group(1), m.group(2))
            end_min = _parse_minutes(m.group(3), m.group(4))
            if start_min is None or end_min is None:
                continue
            parsed_any_rule = True

            if end_min > start_min:
                # Normal same-day window
                if cur_day in day_set and start_min <= cur_min < end_min:
                    matched_open = True
                    explicit_off = False
            else:
                # Overnight window (e.g., 18:00-02:00)
                if cur_day in day_set and cur_min >= start_min:
                    matched_open = True
                    explicit_off = False
                elif prev_day in day_set and cur_min < end_min:
                    matched_open = True
                    explicit_off = False

    if not parsed_any_rule:
        return None
    if explicit_off:
        return False
    return matched_open
