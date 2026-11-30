import json
import threading
import time
import urllib.request

import pytest
from django.core.cache import cache

from discovery.embedding import client
from discovery.embedding.server import make_server

LOCMEM = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}


class FakeModel:
    def __init__(self, delay: float = 0.0):
        self.calls = 0
        self.delay = delay

    def __call__(self, texts):
        self.calls += 1
        time.sleep(self.delay)
        return [[0.1] * 384 for _ in texts]


@pytest.fixture
def serve():
    servers = []

    def _start(embed_fn):
        srv = make_server("127.0.0.1", 0, embed_fn=embed_fn)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        servers.append(srv)
        return f"http://127.0.0.1:{srv.server_address[1]}"

    yield _start
    for srv in servers:
        srv.shutdown()
        srv.server_close()


def _post(url, body):
    req = urllib.request.Request(
        f"{url}/embed",
        data=json.dumps(body).encode(),
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    return urllib.request.urlopen(req, timeout=2)


def test_server_embeds_and_validates(serve):
    url = serve(FakeModel())
    with _post(url, {"text": "açaí"}) as resp:
        assert len(json.loads(resp.read())["vector"]) == 384
    with pytest.raises(urllib.error.HTTPError) as err:
        _post(url, {"text": "  "})
    assert err.value.code == 400
    with urllib.request.urlopen(f"{url}/health", timeout=2) as resp:
        assert json.loads(resp.read()) == {"ok": True}


@pytest.fixture
def enabled(settings):
    settings.CACHES = LOCMEM
    settings.DISCOVERY_SEMANTIC_ENABLED = True
    settings.EMBEDDER_TIMEOUT_SECONDS = 0.15
    cache.clear()
    yield settings
    cache.clear()


def test_client_returns_vector_and_caches(serve, enabled):
    model = FakeModel()
    enabled.EMBEDDER_URL = serve(model)
    assert len(client.embed_query("Açaí ")) == 384
    assert len(client.embed_query("açaí")) == 384  # same normalized text → cache
    assert model.calls == 1


def test_client_timeout_returns_none_fast(serve, enabled):
    enabled.EMBEDDER_URL = serve(FakeModel(delay=3.0))
    started = time.monotonic()
    assert client.embed_query("rolê à noite") is None
    # Server takes 3 s; the 0.15 s timeout must cut it far earlier (slack for slow CI).
    assert time.monotonic() - started < 1.5


def test_client_unreachable_returns_none(enabled):
    enabled.EMBEDDER_URL = "http://127.0.0.1:9"
    assert client.embed_query("pizza") is None


def test_client_disabled_never_calls(serve, settings):
    model = FakeModel()
    settings.DISCOVERY_SEMANTIC_ENABLED = False
    settings.EMBEDDER_URL = serve(model)
    assert client.embed_query("pizza") is None
    assert model.calls == 0


def test_client_rejects_non_finite_vectors(serve, enabled):
    def bad(texts):
        return [[float("nan")] + [0.1] * 383 for _ in texts]

    enabled.EMBEDDER_URL = serve(bad)
    assert client.embed_query("pizza") is None


def test_client_embeds_raw_text_with_accents(serve, enabled):
    """Places are embedded with accents; the query must be too ('açaí', not 'acai')."""
    seen = []

    def spy(texts):
        seen.extend(texts)
        return [[0.1] * 384 for _ in texts]

    enabled.EMBEDDER_URL = serve(spy)
    client.embed_query("  Açaí  ")
    assert seen == ["Açaí"]


def test_cache_key_includes_model():
    from discovery.embedding.model import MODEL_NAME, text_hash

    assert (
        client._cache_key("acai") == f"disc:qvec:v1:{text_hash(MODEL_NAME + '|acai')}"
    )


def test_client_refuses_non_http_embedder_url(enabled, tmp_path):
    # A local file that *looks like* a valid embedder answer must still be refused.
    (tmp_path / "embed").write_text(json.dumps({"vector": [0.1] * 384}))
    enabled.EMBEDDER_URL = f"file://{tmp_path}"
    assert client.embed_query("pizza") is None
