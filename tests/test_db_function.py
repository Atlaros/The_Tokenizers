import sys
from pathlib import Path

# Add ingest/ to path
sys.path.append(str(Path(__file__).resolve().parent.parent / "ingest"))

from ingest import crear_cliente


def test_supabase_rpc_function():
    print("Connecting to Supabase client...")
    cliente = crear_cliente()

    # Generate a zero embedding of length 768
    embedding = [0.0] * 768

    print("Calling match_documentos RPC function...")
    res = cliente.rpc("match_documentos", {
        "query_embedding": embedding,
        "match_count": 2,
        "similitud_minima": 0.0
    }).execute()

    print(f"Response: {res.data}")
    assert isinstance(res.data, list), "RPC should return a list"

    # Even if database is empty, it should return a valid list (length 0 or more)
    print(f"✓ match_documentos RPC returned {len(res.data)} matching documents.")
    print("✓ test_supabase_rpc_function passed successfully!")


if __name__ == "__main__":
    test_supabase_rpc_function()
