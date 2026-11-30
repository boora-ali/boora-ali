import logging
import re
from typing import Any
from urllib.parse import urlsplit, urlunsplit

SENSITIVE_DISCOVERY_PARAMS = frozenset({"lat", "lng", "bbox", "q"})

_DISCOVERY_URL_RE = re.compile(
    r"(/api/discovery[^\s\"']*)\?[^\s\"']*",
    re.IGNORECASE,
)
_SENSITIVE_KV_RE = re.compile(
    r"\b(lat|lng|bbox|q)=([^\s&\"',;]+)",
    re.IGNORECASE,
)


def sanitize_discovery_text(text: str) -> str:
    """Strip query strings from /api/discovery/* URLs and redact sensitive params."""
    if not text:
        return text
    cleaned = _DISCOVERY_URL_RE.sub(r"\1", text)
    cleaned = _SENSITIVE_KV_RE.sub(r"\1=[REDACTED]", cleaned)
    return cleaned


def sanitize_discovery_url(url: str) -> str:
    """Strip query string when URL path starts with /api/discovery/."""
    if not url:
        return url
    parts = urlsplit(url)
    if "/api/discovery" in parts.path:
        return urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))
    return url


def sanitize_span_attributes(attributes: dict[str, Any]) -> dict[str, Any]:
    """Return a sanitized copy of OpenTelemetry span attributes for discovery."""
    is_discovery = any(
        isinstance(v, str) and "/api/discovery" in v for v in attributes.values()
    )
    if not is_discovery:
        return dict(attributes)

    sanitized: dict[str, Any] = {}
    for key, value in attributes.items():
        if key in ("url.query", "http.query"):
            continue
        if isinstance(value, str):
            if key in ("http.target", "url.full", "http.url", "http.route"):
                sanitized[key] = sanitize_discovery_url(value)
            else:
                sanitized[key] = sanitize_discovery_text(value)
        else:
            sanitized[key] = value
    return sanitized


class DiscoveryPrivacyLogFilter(logging.Filter):
    """Logging filter that strips coordinates and search queries on discovery routes."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = sanitize_discovery_text(record.msg)
        if record.args:
            if isinstance(record.args, dict):
                record.args = {
                    k: sanitize_discovery_text(v) if isinstance(v, str) else v
                    for k, v in record.args.items()
                }
            elif isinstance(record.args, tuple):
                record.args = tuple(
                    sanitize_discovery_text(a) if isinstance(a, str) else a
                    for a in record.args
                )
        return True


class DiscoveryPrivacySpanProcessor:
    """OpenTelemetry SpanProcessor that strips coordinates from /api/discovery spans."""

    def on_start(self, span: Any, parent_context: Any = None) -> None:
        self._scrub_span(span)

    def on_end(self, span: Any) -> None:
        self._scrub_span(span)

    def shutdown(self) -> None:
        pass

    def force_flush(self, timeout_millis: int = 30000) -> bool:
        return True

    @staticmethod
    def _scrub_span(span: Any) -> None:
        attrs = getattr(span, "attributes", None)
        if not attrs:
            return
        sanitized = sanitize_span_attributes(dict(attrs))
        raw_attrs = getattr(span, "_attributes", None)
        if isinstance(raw_attrs, dict):
            raw_attrs.clear()
            raw_attrs.update(sanitized)
        elif hasattr(span, "set_attribute"):
            for k, v in sanitized.items():
                span.set_attribute(k, v)
