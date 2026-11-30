"""Local multilingual sentence embeddings (fastembed / ONNX, CPU).

Must not import Django: it is also loaded by the standalone `embedder` service
and at image build time to bake the model weights.
"""

from __future__ import annotations

import hashlib
import math
import os
from functools import lru_cache

MODEL_NAME = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
DIM = 384
_SEPARATOR = " · "


def place_embedding_text(name: str, overture_category: str, locality: str) -> str:
    parts = [
        name.strip(),
        (overture_category or "").replace("_", " ").strip(),
        (locality or "").strip(),
    ]
    return _SEPARATOR.join(p for p in parts if p)


def text_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8"), usedforsecurity=False).hexdigest()[:16]


@lru_cache(maxsize=1)
def _load_model():
    from fastembed import TextEmbedding

    threads = int(os.environ.get("EMBEDDER_THREADS", "2"))
    cache_dir = os.environ.get("FASTEMBED_CACHE_PATH") or None
    return TextEmbedding(MODEL_NAME, threads=threads, cache_dir=cache_dir)


def _normalize(vec) -> list[float]:
    values = [float(v) for v in vec]
    norm = math.sqrt(sum(v * v for v in values)) or 1.0
    return [v / norm for v in values]


def embed_texts(texts: list[str], batch_size: int = 256) -> list[list[float]]:
    if not texts:
        return []
    return [_normalize(v) for v in _load_model().embed(texts, batch_size=batch_size)]
