# 🧾 AuditorIA

> Asistente de IA especializado en el **régimen tributario y las normas de auditoría de Bolivia**.
> Hackathon **Build With AI 2026** · GDG · Equipo **The_Tokenizers**

AuditorIA responde consultas tributarias y de auditoría con respuestas **fundamentadas en la
normativa boliviana** (Ley 843, RAU, RTS, RND del SIN, Código Tributario, normas de auditoría),
citando las fuentes y manteniendo el **historial contable y de conversación** de cada cliente.

---

## 👥 Equipo The_Tokenizers

| Integrante | Rol |
|---|---|
| _(completar nombre)_ | _(rol)_ |
| _(completar nombre)_ | _(rol)_ |
| _(completar nombre)_ | _(rol)_ |

> Todos los integrantes deben figurar como **colaboradores** del repositorio.

---

## 🎯 Problema

La complejidad y los cambios frecuentes de la normativa tributaria boliviana generan **errores de
cumplimiento, sanciones y alta informalidad**, especialmente en PYMEs y contadores con poco acceso
a asesoría especializada. Consultar la ley correcta y vigente es lento y propenso a error.

### Aplicación en Santa Cruz 🌱

Santa Cruz es el **motor agroindustrial de Bolivia**. Miles de productores y PYMEs agroindustriales
operan bajo regímenes como el **RAU (Régimen Agropecuario Unificado)** y enfrentan barreras de
cumplimiento tributario. AuditorIA acerca asesoría tributaria confiable y trazable a este sector,
reduciendo informalidad y errores de declaración.

---

## 🧩 Solución

Un **agente conversacional con RAG** (Retrieval-Augmented Generation) que:

1. Identifica al cliente y recupera su historial (primera vez vs. recurrente).
2. Busca semánticamente la normativa relevante en una base vectorial.
3. Genera una respuesta **citando los artículos/fuentes** y advirtiendo que no sustituye asesoría profesional.
4. Persiste la conversación y el estado contable del cliente.

---

## 🏗️ Arquitectura

```mermaid
flowchart TD
    U[👤 Usuario] -->|chat| FE[Frontend Streamlit]
    FE -->|POST /webhook HTTPS + secret| N8N{{n8n · Orquestador}}
    N8N -->|1. ¿cliente? historial| SB[(Supabase Postgres<br/>+ RLS)]
    N8N -->|2. embedding consulta| G[Google text-embedding-004]
    N8N -->|3. match_documentos| PG[(Supabase pgvector<br/>base legal BO)]
    N8N -->|4. prompt RAG| GROQ[Groq · Llama 3.3 70B]
    N8N -->|5. guarda mensaje/estado| SB
    N8N -->|respuesta + fuentes| FE

    subgraph Ingesta offline
      DOCS[Leyes / RND / Normas auditoría] --> ING[ingest.py<br/>chunk + embeddings] --> PG
    end
```

**Flujo del orquestador (n8n):** `Webhook → Validar → Buscar cliente → Embedding → Match documentos → Construir prompt → Groq → Formatear → Responder`.

---

## 🛠️ Tecnologías

| Capa | Tecnología | Por qué |
|---|---|---|
| Orquestación | **n8n** | Flujos visuales, integración de APIs/agentes, rápido para demo |
| Base de datos | **Supabase (PostgreSQL)** | Auth + RLS multi-tenant + `pgvector` en una sola pieza |
| Búsqueda semántica | **pgvector** | Vectores dentro de la misma BD, sin servicio extra |
| Embeddings | **Google `text-embedding-004`** (768d) | Gratuito, multilingüe, ideal en hackathon GDG |
| LLM generación | **Groq · Llama 3.3 70B** | Modelo open-source, inferencia ultra rápida |
| Frontend | **Streamlit** | Chat funcional en Python en minutos |
| Ingesta | **Python** (`supabase`, `tiktoken`, `pypdf`) | Chunking + embeddings reproducibles |

---

## 🔐 Seguridad y buenas prácticas

- **RLS multi-tenant**: cada usuario solo accede a los datos de su organización (`db/02_rls.sql`).
- **Service role solo en backend/n8n/ingesta**; el frontend usa la clave `anon` (respeta RLS).
- **Secretos en variables de entorno** (`.env`, nunca versionado). Ver `.env.example`.
- **Autenticación del webhook** con secreto compartido (`x-auditoria-secret`).
- **Anti-alucinación**: el LLM responde solo con el contexto recuperado y **cita fuentes**.
- **Disclaimer legal** obligatorio en cada respuesta.
- **Sanitización** de la entrada (límite de longitud, validación de campos).

---

## 🚀 Puesta en marcha

### 1. Base de datos (Supabase)

Crea un proyecto en [supabase.com](https://supabase.com) y ejecuta en el **SQL Editor**, en orden:

```text
db/01_schema.sql      # extensiones, tablas, pgvector, índices
db/02_rls.sql         # políticas RLS multi-tenant
db/03_functions.sql   # función match_documentos (RAG)
db/04_seed.sql        # (opcional) org y cliente demo
```

### 2. Variables de entorno

```bash
cp .env.example .env   # completa SUPABASE_*, GOOGLE_API_KEY, GROQ_API_KEY, N8N_SHARED_SECRET
```

### 3. Ingestar la base legal

```bash
cd ingest
pip install -r requirements.txt

# A) Corpus inicial de ejemplo (rápido para probar)
bash ingest_all.sh

# B) Documentos propios (.txt .md .pdf .docx .html e imágenes vía OCR)
python ingest.py --tipo ley --titulo "Ley 843" --fuente "https://www.impuestos.gob.bo" data/raw/ley_843.pdf

# C) Scraping dirigido y seguro de páginas oficiales (whitelist + anti-SSRF)
python scrape.py --tipo rnd --titulo "RND facturación" https://www.impuestos.gob.bo/RUTA
```

> Formatos soportados por `ingest.py`: `.txt`, `.md`, `.pdf` (con texto), `.docx`, `.html`,
> e imágenes (`.png/.jpg/...`) vía **OCR** (requiere `sudo apt install tesseract-ocr tesseract-ocr-spa`).
> La base vectorial es agnóstica al formato: lo que se almacena es el **texto extraído** + su embedding.

### 4. Orquestador n8n

1. Levanta n8n (`npx n8n` o Docker) con las variables de entorno del `.env` accesibles.
2. **Import from File** → `n8n/auditoria_workflow.json`.
3. Activa el workflow y copia la URL del webhook a `N8N_WEBHOOK_URL`.

### 5. Frontend (Streamlit)

```bash
cd frontend
pip install -r requirements.txt
cp .streamlit/secrets.toml.example .streamlit/secrets.toml   # completa URL/secreto/cliente
streamlit run app.py
```

El chat mantiene el `conversacion_id` en `st.session_state` y lo reenvía en cada turno
(memoria), mostrando la **respuesta** y las **fuentes legales citadas**. El botón
"Nueva conversación" reinicia el contexto.

---

## 📁 Estructura del repositorio

```
AuditorIA/
├── db/                  # esquema SQL, RLS, función RAG, seed
├── ingest/              # pipeline de embeddings (Python)
├── n8n/                 # workflow del orquestador (importable)
├── docs/                # arquitectura y análisis de negocio (FODA/PESTEL/Lean Canvas)
├── .env.example
└── README.md
```

---

## 📊 Documentación de negocio

Ver [`docs/analisis_negocio.md`](docs/analisis_negocio.md): **FODA, PESTEL y Lean Canvas**.
Ver [`docs/arquitectura.md`](docs/arquitectura.md): detalle técnico y decisiones.

---

## ⚠️ Aviso

AuditorIA es una herramienta de apoyo informativo. **No sustituye** la asesoría de un
profesional contable o tributario habilitado.
