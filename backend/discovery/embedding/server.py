"""Tiny internal HTTP service that embeds search queries (no Django).

    python -m discovery.embedding.server     # binds 0.0.0.0:8090

POST /embed {"text": "..."} -> {"vector": [...]}   ·   GET /health -> {"ok": true}
Internal compose network only: never published on a host port.
"""

from __future__ import annotations

import json
import logging
import os
from collections.abc import Callable
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from discovery.embedding.model import embed_texts

logger = logging.getLogger(__name__)
MAX_TEXT_CHARS = 200
MAX_BODY_BYTES = 4096


def make_server(
    host: str,
    port: int,
    embed_fn: Callable[[list[str]], list[list[float]]] = embed_texts,
) -> ThreadingHTTPServer:
    class Handler(BaseHTTPRequestHandler):
        def _send(self, status: int, payload: dict) -> None:
            body = json.dumps(payload).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_GET(self):  # noqa: N802
            if self.path == "/health":
                self._send(200, {"ok": True})
            else:
                self._send(404, {"error": "not found"})

        def do_POST(self):  # noqa: N802
            if self.path != "/embed":
                return self._send(404, {"error": "not found"})
            length = int(self.headers.get("Content-Length") or 0)
            if length <= 0 or length > MAX_BODY_BYTES:
                return self._send(400, {"error": "bad body"})
            try:
                text = str(json.loads(self.rfile.read(length))["text"]).strip()
            except (ValueError, KeyError, TypeError):
                return self._send(400, {"error": "bad json"})
            if not text:
                return self._send(400, {"error": "empty text"})
            try:
                vector = embed_fn([text[:MAX_TEXT_CHARS]])[0]
            except Exception:  # noqa: BLE001
                logger.exception("embedding failed")
                return self._send(500, {"error": "embedding failed"})
            return self._send(200, {"vector": vector})

        def log_message(self, fmt, *args):  # quiet: no query text in logs (LGPD)
            return

    return ThreadingHTTPServer((host, port), Handler)


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    embed_fn = embed_texts
    embed_fn(["warm up"])  # load the model before accepting traffic
    port = int(os.environ.get("EMBEDDER_PORT", "8090"))
    # Must listen on all interfaces inside its container; the compose service
    # publishes no port, so only the internal network can reach it.
    server = make_server("0.0.0.0", port, embed_fn=embed_fn)  # noqa: S104 # nosec B104
    logger.info("embedder listening on :%s", port)
    server.serve_forever()


if __name__ == "__main__":
    main()
