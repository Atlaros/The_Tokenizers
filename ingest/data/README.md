# Datos de la base de conocimiento legal

Coloca aquí los documentos a ingestar (`.txt`, `.md` o `.pdf`).

> Los **embeddings de normativa** se crean **solo** al ejecutar `ingest.py` / `scrape.py`.  
> El chat del agente **consulta** esa base con búsqueda semántica; no ingesta archivos del usuario en `documentos`.

## Fuentes recomendadas (tributario y auditoría - Bolivia)

- **Ley 843** (Texto Ordenado) — IVA, IT, IUE, RC-IVA.
- **Régimen Agropecuario Unificado (RAU)** — clave para Santa Cruz (agro).
- **Régimen Tributario Simplificado (RTS)** y **Sistema Tributario Integrado (STI)**.
- **Resoluciones Normativas de Directorio (RND)** del SIN vigentes.
- **Código Tributario Boliviano** (Ley 2492).
- **Normas de Auditoría** aplicables en Bolivia (NIA adoptadas / pronunciamientos del CAUB).

> ⚠️ Verifica siempre que uses la versión vigente y de fuente oficial
> (Gaceta Oficial / Servicio de Impuestos Nacionales).

## Ejemplo de ingesta

```bash
cd ingest
pip install -r requirements.txt
python ingest.py --tipo ley --titulo "Ley 843" --fuente "https://www.impuestos.gob.bo" data/raw/ley_843.pdf
python ingest.py --tipo rnd --titulo "RND RAU" data/raw/rau.txt
```
