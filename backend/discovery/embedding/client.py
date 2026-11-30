"""Embed a search query via the internal `embedder` service. Never raises."""

from __future__ import annotations

import json
import logging
import math
import urllib.parse
import urllib.request

from django.conf import settings
from django.core.cache import cache

from discovery.category_map import normalize_text
from discovery.embedding.model import DIM, MODEL_NAME, text_hash

logger = logging.getLogger(__name__)
QUERY_VECTOR_TTL_SECONDS = 7 * 24 * 60 * 60


def _cache_key(norm: str) -> str:
    # Model in the key: a model change never serves stale query vectors.
    return f"disc:qvec:v1:{text_hash(MODEL_NAME + '|' + norm)}"


def embed_query(text: str) -> list[float] | None:
    """Vector for a search query, or None (feature off, embedder down/slow)."""
    url = getattr(settings, "EMBEDDER_URL", "")
    if not getattr(settings, "DISCOVERY_SEMANTIC_ENABLED", False) or not url:
        return None
    if urllib.parse.urlsplit(url).scheme not in ("http", "https"):
        # Never let a misconfigured URL read local files (file://) etc.
        logger.warning("EMBEDDER_URL must be http(s); semantic tier disabled")
        return None
    norm = normalize_text(text)
    if not norm:
        return None

    key = _cache_key(norm)
    try:
        cached = cache.get(key)
    except Exception:  # noqa: BLE001
        cached = None
    if cached:
        return cached

    req = urllib.request.Request(
        f"{url.rstrip('/')}/embed",
        # Embed the raw text (accents kept, like place texts); cache by normalized.
        data=json.dumps({"text": " ".join(text.split())}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        timeout = float(getattr(settings, "EMBEDDER_TIMEOUT_SECONDS", 0.15))
        # Scheme restricted to http(s) above.
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310 # nosec B310
            vector = json.loads(resp.read())["vector"]
    except Exception:  # noqa: BLE001 — timeout, refused, bad payload: search goes on
        logger.info("embedder unavailable; semantic tier skipped")
        return None
    if (
        not isinstance(vector, list)
        or len(vector) != DIM
        or not all(isinstance(v, int | float) and math.isfinite(v) for v in vector)
    ):
        return None

    try:
        cache.set(key, vector, timeout=QUERY_VECTOR_TTL_SECONDS)
    except Exception:  # noqa: BLE001
        pass
    return vector
