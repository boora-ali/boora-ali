import os

import pytest

from discovery.embedding.model import (
    DIM,
    MODEL_NAME,
    embed_texts,
    place_embedding_text,
    text_hash,
)


def test_place_text_format():
    assert (
        place_embedding_text("Largo Tacacaria", "brazilian_restaurant", "Manaus")
        == "Largo Tacacaria · brazilian restaurant · Manaus"
    )
    assert place_embedding_text("Bar X", "bar", "") == "Bar X · bar"
    assert place_embedding_text("Bar X", "", "") == "Bar X"


def test_text_hash_stable_and_short():
    h = text_hash("Teatro Amazonas · music venue · Manaus")
    assert len(h) == 16
    assert h == text_hash("Teatro Amazonas · music venue · Manaus")
    assert h != text_hash("Teatro Amazonas · theatre venue · Manaus")


def test_model_constants():
    assert MODEL_NAME == "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    assert DIM == 384


@pytest.mark.slow
@pytest.mark.skipif(os.environ.get("RUN_SLOW") != "1", reason="downloads the model")
def test_embed_texts_shape_norm_and_meaning():
    query, sushi, bar = embed_texts(
        [
            "comida japonesa",
            "Hokkaido Sushi · japanese restaurant",
            "Bar do Armando · bar",
        ]
    )
    assert len(query) == DIM
    assert sum(v * v for v in query) == pytest.approx(1.0, abs=1e-3)

    def cos(a, b):
        return sum(x * y for x, y in zip(a, b, strict=True))

    assert cos(query, sushi) > cos(query, bar)
