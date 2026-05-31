"""AuditorIA · Scraper dirigido y seguro de documentación oficial.

Descarga páginas concretas (NO hace crawling de sitios completos), extrae el
contenido principal limpio (sin menús/footers) con trafilatura y lo ingesta en
la base vectorial reutilizando el pipeline de embeddings.

Seguridad (anti-SSRF): solo http(s), whitelist de dominios oficiales por
defecto, y bloqueo de hosts privados/loopback.

Uso:
    pip install -r requirements.txt
    python scrape.py --tipo ley --titulo "Ley 843" https://www.impuestos.gob.bo/pagina
    python scrape.py --url-file urls.txt --tipo rnd
    # Para permitir un dominio extra:
    python scrape.py --permitir-dominio otrositio.gob.bo https://otrositio.gob.bo/x
"""
from __future__ import annotations

import argparse
import ipaddress
import socket
import sys
from urllib.parse import urlparse

import requests

from ingest import crear_cliente, ingestar_texto

# Dominios oficiales permitidos por defecto (tributario/auditoría Bolivia)
WHITELIST_DEFECTO = {
    "impuestos.gob.bo",
    "www.impuestos.gob.bo",
    "gacetaoficialdebolivia.gob.bo",
    "www.gacetaoficialdebolivia.gob.bo",
    "lexivox.org",
    "www.lexivox.org",
    "caub.org.bo",
    "www.caub.org.bo",
}


def _host_es_privado(host: str) -> bool:
    """True si el host resuelve a una IP privada/loopback/link-local (anti-SSRF)."""
    try:
        infos = socket.getaddrinfo(host, None)
    except socket.gaierror:
        return True  # no resuelve -> tratar como no seguro
    for info in infos:
        ip = info[4][0]
        try:
            addr = ipaddress.ip_address(ip)
        except ValueError:
            continue
        if addr.is_private or addr.is_loopback or addr.is_link_local or addr.is_reserved:
            return True
    return False


def validar_url(url: str, whitelist: set[str]) -> None:
    """Valida esquema, dominio y que el host no sea privado. Aborta si es inseguro."""
    p = urlparse(url)
    if p.scheme not in ("http", "https"):
        sys.exit(f"[BLOQUEADO] Esquema no permitido en {url} (solo http/https).")
    host = (p.hostname or "").lower()
    if not host:
        sys.exit(f"[BLOQUEADO] URL sin host: {url}")
    if whitelist and host not in whitelist:
        sys.exit(
            f"[BLOQUEADO] Dominio no autorizado: {host}\n"
            f"  Autorizados: {', '.join(sorted(whitelist))}\n"
            f"  Usa --permitir-dominio {host} si confías en él."
        )
    if _host_es_privado(host):
        sys.exit(f"[BLOQUEADO] El host {host} resuelve a una IP privada (posible SSRF).")


def extraer_texto(url: str) -> str:
    """Descarga y extrae el contenido principal limpio."""
    try:
        import trafilatura
    except ImportError:
        sys.exit("[ERROR] Instala trafilatura: pip install trafilatura")
    descargado = trafilatura.fetch_url(url)
    if descargado:
        texto = trafilatura.extract(
            descargado, include_comments=False, include_tables=True, favor_recall=True
        )
        if texto:
            return texto.strip()
    # Fallback: descarga simple + extract sobre el HTML crudo
    resp = requests.get(url, timeout=30, headers={"User-Agent": "AuditorIA-Scraper/1.0"})
    resp.raise_for_status()
    texto = trafilatura.extract(resp.text, include_comments=False) or ""
    return texto.strip()


def main() -> None:
    parser = argparse.ArgumentParser(description="Scraper dirigido y seguro para AuditorIA.")
    parser.add_argument("urls", nargs="*", help="Una o más URLs a ingestar")
    parser.add_argument("--url-file", help="Archivo con una URL por línea")
    parser.add_argument("--tipo", default="ley", help="ley | rnd | decreto | norma_auditoria")
    parser.add_argument("--titulo", default="", help="Título (si se omite, usa el de la página)")
    parser.add_argument("--permitir-dominio", action="append", default=[], help="Añade dominio a la whitelist")
    parser.add_argument("--sin-whitelist", action="store_true", help="Desactiva la whitelist (no recomendado)")
    args = parser.parse_args()

    urls = list(args.urls)
    if args.url_file:
        with open(args.url_file, encoding="utf-8") as fh:
            urls += [ln.strip() for ln in fh if ln.strip() and not ln.startswith("#")]
    if not urls:
        sys.exit("[ERROR] Indica al menos una URL o --url-file.")

    whitelist = set() if args.sin_whitelist else (WHITELIST_DEFECTO | set(args.permitir_dominio))

    cliente = crear_cliente()
    total = 0
    for url in urls:
        validar_url(url, whitelist)
        print(f"\n→ Scrapeando {url} ...")
        texto = extraer_texto(url)
        if len(texto) < 50:
            print(f"[WARN] Texto muy corto o vacío en {url}, se omite.")
            continue
        titulo = args.titulo or urlparse(url).path.rstrip("/").split("/")[-1] or url
        total += ingestar_texto(
            cliente, texto, args.tipo, titulo, fuente=url, extra_meta={"url": url}
        )
    print(f"\n✓ Scraping completo: {total} chunks insertados.")


if __name__ == "__main__":
    main()
