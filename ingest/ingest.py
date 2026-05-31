"""AuditorIA · Pipeline de ingesta de la base de conocimiento legal.

Lee documentos (.txt, .md, .pdf) desde ingest/data/, los trocea en chunks
de ~512 tokens con 50 de solapamiento, genera embeddings con Google
text-embedding-004 (768 dim) y los inserta en la tabla `documentos` de
Supabase usando la clave service_role.

Uso:
    pip install -r requirements.txt
    python ingest.py --tipo ley --titulo "Ley 843" --fuente "https://..." archivo.pdf

Variables de entorno requeridas (.env en la raíz del repo):
    SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GOOGLE_API_KEY
"""
from __future__ import annotations

import argparse
import os
import re
import sys
import time
from pathlib import Path
from typing import Iterable

import requests
import tiktoken

from dotenv import load_dotenv
from pypdf import PdfReader
from supabase import Client, create_client

# Carga .env desde la raíz del repositorio (carpeta padre de ingest/)
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
GOOGLE_API_KEY = os.environ.get("GOOGLE_API_KEY")
EMBEDDING_MODEL = os.environ.get("EMBEDDING_MODEL", "text-embedding-004")
EMBEDDING_DIM = int(os.environ.get("EMBEDDING_DIM", "768"))

CHUNK_TOKENS = 512
CHUNK_OVERLAP = 50
EMBED_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    f"{EMBEDDING_MODEL}:embedContent"
)

_tokenizer = tiktoken.get_encoding("cl100k_base")


def detectar_articulo(texto: str, default: str) -> str:
    """Busca patrones de artículos en el texto (ej. Art. 12, Artículo 45, Articulo 4)."""
    patron = r'(?i)\b(art(?:ículo|iculo|\.)\s*\d+(?:\s*(?:bis|ter|quater|[a-zA-Z]\b))?)'
    match = re.search(patron, texto)
    if match:
        limpio = re.sub(r'\s+', ' ', match.group(1)).strip()
        if limpio.lower().startswith("art."):
            return "Art. " + limpio[4:].strip()
        elif limpio.lower().startswith("artículo") or limpio.lower().startswith("articulo"):
            prefijo_len = len("artículo") if limpio.lower().startswith("artículo") else len("articulo")
            return "Art. " + limpio[prefijo_len:].strip()
        return limpio
    return default


def _require_env() -> None:
    faltan = [
        nombre
        for nombre, valor in {
            "SUPABASE_URL": SUPABASE_URL,
            "SUPABASE_SERVICE_ROLE_KEY": SUPABASE_KEY,
            "GOOGLE_API_KEY": GOOGLE_API_KEY,
        }.items()
        if not valor
    ]
    if faltan:
        sys.exit(f"[ERROR] Faltan variables de entorno: {', '.join(faltan)}")


def _leer_html(ruta: Path) -> str:
    """Extrae texto de HTML quitando etiquetas (sin dependencias extra)."""
    import re
    from html import unescape

    crudo = ruta.read_text(encoding="utf-8", errors="ignore")
    crudo = re.sub(r"(?is)<(script|style).*?>.*?</\1>", " ", crudo)
    texto = re.sub(r"(?s)<[^>]+>", " ", crudo)
    return unescape(re.sub(r"[ \t]*\n[ \t]*", "\n", texto)).strip()


def _leer_docx(ruta: Path) -> str:
    """Extrae texto de .docx (requiere python-docx)."""
    try:
        from docx import Document
    except ImportError:
        sys.exit("[ERROR] Para .docx instala: pip install python-docx")
    doc = Document(str(ruta))
    return "\n".join(p.text for p in doc.paragraphs if p.text.strip())


def _leer_imagen(ruta: Path) -> str:
    """Extrae texto de una imagen vía OCR (requiere pytesseract + Pillow y el
    binario Tesseract instalado en el sistema). Útil para facturas/leyes escaneadas."""
    try:
        import pytesseract
        from PIL import Image
    except ImportError:
        sys.exit(
            "[ERROR] Para imágenes instala: pip install pytesseract pillow\n"
            "        y el binario OCR: sudo apt install tesseract-ocr tesseract-ocr-spa"
        )
    imagen = Image.open(ruta)
    try:
        texto = pytesseract.image_to_string(imagen, lang="spa")
    except Exception:
        # Si no está el paquete de idioma español, usa el idioma por defecto.
        texto = pytesseract.image_to_string(imagen)
    texto = texto.strip()
    if not texto:
        print(f"[WARN] OCR no extrajo texto de {ruta.name} (¿imagen sin texto legible?).")
    return texto


IMAGENES = {".png", ".jpg", ".jpeg", ".tiff", ".tif", ".bmp", ".webp"}


def leer_documento(ruta: Path) -> str:
    """Extrae texto plano de .txt, .md, .pdf, .docx, .html o imágenes (OCR)."""
    sufijo = ruta.suffix.lower()
    if sufijo == ".pdf":
        lector = PdfReader(str(ruta))
        return "\n".join((pagina.extract_text() or "") for pagina in lector.pages)
    if sufijo == ".docx":
        return _leer_docx(ruta)
    if sufijo in (".html", ".htm"):
        return _leer_html(ruta)
    if sufijo in IMAGENES:
        return _leer_imagen(ruta)
    return ruta.read_text(encoding="utf-8", errors="ignore")


def trocear(texto: str) -> list[str]:
    """Divide en chunks de CHUNK_TOKENS tokens con CHUNK_OVERLAP de solapamiento."""
    tokens = _tokenizer.encode(texto)
    chunks: list[str] = []
    paso = CHUNK_TOKENS - CHUNK_OVERLAP
    for inicio in range(0, len(tokens), paso):
        ventana = tokens[inicio : inicio + CHUNK_TOKENS]
        if not ventana:
            break
        fragmento = _tokenizer.decode(ventana).strip()
        if fragmento:
            chunks.append(fragmento)
    return chunks


def embed(texto: str, reintentos: int = 4) -> list[float]:
    """Genera el embedding de un texto vía Google Generative Language API."""
    payload = {
        "model": f"models/{EMBEDDING_MODEL}",
        "content": {"parts": [{"text": texto}]},
        "taskType": "RETRIEVAL_DOCUMENT",
        # gemini-embedding-001 entrega 3072 dims por defecto; pedimos 768
        # para encajar con el esquema vector(768) de Supabase.
        "outputDimensionality": EMBEDDING_DIM,
    }
    for intento in range(reintentos):
        resp = requests.post(
            EMBED_URL,
            params={"key": GOOGLE_API_KEY},
            json=payload,
            timeout=30,
        )
        if resp.status_code == 200:
            valores = resp.json()["embedding"]["values"]
            if len(valores) != EMBEDDING_DIM:
                sys.exit(
                    f"[ERROR] El modelo devolvió {len(valores)} dims, "
                    f"se esperaban {EMBEDDING_DIM}. Ajusta EMBEDDING_DIM y el schema SQL."
                )
            return valores
        if resp.status_code in (429, 500, 503):
            espera = 2 ** intento
            print(f"  rate-limit/err {resp.status_code}, reintento en {espera}s...")
            time.sleep(espera)
            continue
        sys.exit(f"[ERROR] Embedding falló ({resp.status_code}): {resp.text}")
    sys.exit("[ERROR] Embedding falló tras varios reintentos.")


def ingestar_texto(
    cliente: Client,
    texto: str,
    tipo: str,
    titulo: str,
    fuente: str | None,
    extra_meta: dict | None = None,
    max_chunks: int | None = None,
) -> int:
    """Trocea, genera embeddings e inserta un texto. Devuelve nº de chunks.

    Reutilizable tanto por la ingesta de archivos como por el scraper.
    `max_chunks` limita cuántos chunks se procesan (útil con PDFs grandes).
    """
    chunks = trocear(texto)
    if max_chunks and len(chunks) > max_chunks:
        print(f"  {len(chunks)} chunks; limitando a {max_chunks} (--max-chunks).")
        chunks = chunks[:max_chunks]
    else:
        print(f"  {len(chunks)} chunks generados.")
    total = 0
    filas: list[dict] = []
    for i, chunk in enumerate(chunks):
        vector = embed(chunk)
        articulo_detectado = detectar_articulo(chunk, f"chunk-{i}")
        meta = {"indice": i, "articulo_detectado": articulo_detectado}
        if extra_meta:
            meta.update(extra_meta)
        filas.append(
            {
                "titulo": titulo,
                "fuente": fuente,
                "tipo": tipo,
                "articulo": articulo_detectado,
                "contenido": chunk,
                "embedding": vector,
                "metadata": meta,
            }
        )
        # Inserta por lotes de 50 para no exceder límites de payload
        if len(filas) >= 50:
            cliente.table("documentos").insert(filas).execute()
            total += len(filas)
            print(f"  insertados {total} chunks...")
            filas = []
    if filas:
        cliente.table("documentos").insert(filas).execute()
        total += len(filas)
    return total


def ingestar(
    cliente: Client,
    rutas: Iterable[Path],
    tipo: str,
    titulo: str,
    fuente: str | None,
    max_chunks: int | None = None,
) -> None:
    total = 0
    for ruta in rutas:
        if not ruta.exists():
            print(f"[WARN] No existe: {ruta}, se omite.")
            continue
        print(f"\n→ Procesando {ruta.name} ...")
        texto = leer_documento(ruta)
        total += ingestar_texto(
            cliente, texto, tipo, titulo or ruta.stem, fuente, {"archivo": ruta.name}, max_chunks
        )
    print(f"\n✓ Ingesta completa: {total} chunks insertados.")


def crear_cliente() -> Client:
    """Crea el cliente de Supabase con validación de variables de entorno."""
    _require_env()
    return create_client(SUPABASE_URL, SUPABASE_KEY)


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingesta de documentos legales a Supabase.")
    parser.add_argument("archivos", nargs="+", help="Rutas a .txt/.md/.pdf")
    parser.add_argument("--tipo", default="ley", help="ley | rnd | decreto | norma_auditoria")
    parser.add_argument("--titulo", default="", help="Título del documento")
    parser.add_argument("--fuente", default=None, help="URL/origen del documento")
    parser.add_argument("--max-chunks", type=int, default=None, help="Límite de chunks por documento")
    args = parser.parse_args()

    cliente = crear_cliente()
    ingestar(
        cliente,
        [Path(a) for a in args.archivos],
        tipo=args.tipo,
        titulo=args.titulo,
        fuente=args.fuente,
        max_chunks=args.max_chunks,
    )


if __name__ == "__main__":
    main()
