import sys
from pathlib import Path

# Add ingest/ to path
sys.path.append(str(Path(__file__).resolve().parent.parent / "ingest"))

from ingest import trocear, _tokenizer, detectar_articulo


def test_chunking_and_article_detection():
    # 1. Test detecting article
    text_with_art = "Este es un fragmento del Artículo 14 que habla sobre el IVA."
    art = detectar_articulo(text_with_art, "default-chunk")
    assert art == "Art. 14", f"Expected 'Art. 14', got '{art}'"

    text_with_art_dot = "Según el Art. 8 bis, las alícuotas son..."
    art_dot = detectar_articulo(text_with_art_dot, "default-chunk")
    assert art_dot == "Art. 8 bis", f"Expected 'Art. 8 bis', got '{art_dot}'"

    text_without_art = "Este es un párrafo común sin mención a leyes específicas."
    art_none = detectar_articulo(text_without_art, "default-chunk")
    assert art_none == "default-chunk", f"Expected default value, got '{art_none}'"

    # 2. Test chunking a text of roughly 1000 tokens
    # Generate 1000 tokens using a repeated sequence of words
    token_count = 1000
    words = "palabra " * token_count
    chunks = trocear(words)
    print(f"Generated {len(chunks)} chunks.")

    assert len(chunks) > 1, "Expected text to be chunked into multiple pieces"
    # Ensure chunks have content
    for idx, chunk in enumerate(chunks):
        assert len(chunk) > 0, f"Chunk {idx} is empty"

    print("✓ test_chunking_and_article_detection passed successfully!")


if __name__ == "__main__":
    test_chunking_and_article_detection()
