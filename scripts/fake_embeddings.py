"""Stand-in for OpenAI's /v1/embeddings in E2E runs: same words, close vectors, no network.

Run: python scripts/fake_embeddings.py [port]  (vector size from EMBEDDING_DIM, default 1536)
"""

import hashlib
import json
import math
import os
import random
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DIM = int(os.getenv("EMBEDDING_DIM", "1536"))


def word_vector(word: str) -> list[float]:
    rng = random.Random(hashlib.sha256(word.encode()).digest())
    return [rng.gauss(0, 1) for _ in range(DIM)]


def vector(text: str) -> list[float]:
    # Sum of per-word vectors: texts sharing words land close, so search by meaning still finds them.
    words = re.findall(r"\w+", text.lower()) or [""]
    v = [sum(xs) for xs in zip(*(word_vector(w) for w in words))]
    norm = math.sqrt(sum(x * x for x in v))
    return [x / norm for x in v]


def cosine(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if not self.path.rstrip("/").endswith("/embeddings"):
            self.send_error(404)
            return
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        texts = body["input"] if isinstance(body["input"], list) else [body["input"]]
        data = [{"object": "embedding", "index": i, "embedding": vector(t)} for i, t in enumerate(texts)]
        out = json.dumps(
            {"object": "list", "data": data, "model": body.get("model", "fake"), "usage": {"prompt_tokens": 0, "total_tokens": 0}}
        ).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(out)))
        self.end_headers()
        self.wfile.write(out)


if __name__ == "__main__":
    assert vector("a") == vector("a") and abs(cosine(vector("a"), vector("a")) - 1) < 1e-9
    assert cosine(vector("Jan Kowalski"), vector("OSOBA: Jan Kowalski")) > 0.7
    assert cosine(vector("Jan Kowalski"), vector("KLUB: Inter")) < 0.2
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8001), Handler).serve_forever()
