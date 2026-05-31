<div align="center">

# 🧾 AuditorIA

### Asistente de IA para el Régimen Tributario y Auditoría de Bolivia

[![Hackathon](https://img.shields.io/badge/Build_With_AI_2026-GDG-4285F4?style=for-the-badge&logo=google&logoColor=white)](https://gdg.community.dev)
[![Stack](https://img.shields.io/badge/Stack-n8n_·_Supabase_·_Groq_·_Next.js-blueviolet?style=for-the-badge)](/)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](/)

**Equipo The_Tokenizers** · Hackathon Build With AI 2026 · GDG Santa Cruz

</div>

---

## 📋 Tabla de Contenidos

- [Descripción del Proyecto](#-descripción-del-proyecto)
- [Problema que Resuelve](#-problema-que-resuelve)
- [Solución](#-solución)
- [Arquitectura del Sistema](#-arquitectura-del-sistema)
- [Tecnologías Utilizadas](#-tecnologías-utilizadas)
- [Estructura del Repositorio](#-estructura-del-repositorio)
- [Guía de Instalación](#-guía-de-instalación)
- [Configuración de Variables de Entorno](#-configuración-de-variables-de-entorno)
- [Flujo del Orquestador n8n](#-flujo-del-orquestador-n8n)
- [API Reference](#-api-reference)
- [Modelo de Datos](#-modelo-de-datos)
- [Seguridad](#-seguridad)
- [Frontend Web (Next.js)](#-frontend-web-nextjs)
- [Frontend Streamlit (Legacy)](#-frontend-streamlit-legacy)
- [Pipeline de Ingesta](#-pipeline-de-ingesta)
- [Documentación Adicional](#-documentación-adicional)
- [Próximos Pasos y Roadmap](#-próximos-pasos-y-roadmap)
- [Equipo](#-equipo)
- [Aviso Legal](#-aviso-legal)

---

## 🎯 Descripción del Proyecto

**AuditorIA** es un asistente conversacional impulsado por Inteligencia Artificial, especializado en el **régimen tributario boliviano** y las **normas de auditoría** aplicables en Bolivia. Utiliza la técnica de **RAG** (Retrieval-Augmented Generation) para generar respuestas fundamentadas en la normativa vigente, citando las fuentes legales consultadas.

El sistema está diseñado como un **orquestador multi-agente** que:

1. **Identifica al cliente** y recupera su perfil e historial (cliente nuevo vs. recurrente).
2. **Clasifica la consulta** en un dominio especializado (tributario, auditoría o general).
3. **Busca semánticamente** la normativa relevante en una base vectorial con `pgvector`.
4. **Genera una respuesta** citando artículos y fuentes específicas, con un disclaimer legal obligatorio.
5. **Persiste la conversación**, el estado contable y el perfil del cliente para futuras sesiones.

---

## 🔍 Problema que Resuelve

La complejidad y los cambios frecuentes de la normativa tributaria boliviana generan:

- **Errores de cumplimiento** que derivan en sanciones y multas del SIN.
- **Alta informalidad**, especialmente en PYMEs y el sector agropecuario de Santa Cruz.
- **Dificultad de acceso** a asesoría tributaria especializada, confiable y actualizada.
- **Tiempos largos** para consultar la ley correcta y vigente.

### 🌱 Impacto en Santa Cruz

Santa Cruz es el **motor agroindustrial de Bolivia**. Miles de productores y PYMEs agroindustriales operan bajo regímenes como el **RAU** (Régimen Agropecuario Unificado) y enfrentan barreras significativas de cumplimiento tributario. AuditorIA acerca asesoría tributaria confiable y trazable a este sector, reduciendo la informalidad y los errores en declaraciones.

---

## 🧩 Solución

Un **sistema multi-agente con RAG** orquestado por n8n que implementa:

| Característica | Descripción |
|---|---|
| 🤖 **Multi-agente** | Agente Clasificador + Especialistas por dominio (tributario/auditoría/general) |
| 📚 **RAG trazable** | Búsqueda semántica sobre normativa boliviana con citas de fuentes |
| 🧠 **Memoria dual** | Historial conversacional + perfil persistente del cliente |
| 📎 **Análisis documental** | Subida y análisis de PDFs, Word, Excel e imágenes (OCR/Vision) |
| 🔐 **Multi-tenant** | Aislamiento de datos por organización con RLS de PostgreSQL |
| 🛡️ **Anti-alucinación** | Respuestas fundamentadas solo en contexto recuperado + disclaimer legal |
| 🌙 **UI moderna** | Interfaz Next.js con dark/light mode, autenticación y historial |

---

## 🏗️ Arquitectura del Sistema

```mermaid
flowchart TD
    U[👤 Usuario] -->|chat / login| WEB[Web App<br/>Next.js + Supabase Auth]
    WEB -->|POST /api/chat<br/>Bearer token| API[API Routes<br/>Next.js Server]
    API -->|POST /webhook HTTPS<br/>+ x-auditoria-secret| N8N{{n8n<br/>Orquestador Multi-Agente}}

    N8N -->|1. Perfil + historial| SB[(Supabase PostgreSQL<br/>+ RLS multi-tenant)]
    N8N -->|2. Clasificar dominio| GROQ_R[Groq/Cohere · modelo chico]
    N8N -->|3. RAG semántico| GEMINI[Google embedding consulta<br/>+ match_documentos]
    GEMINI --> PG[(Supabase pgvector<br/>Normativa ingestada manual)]
    N8N -->|4. Prompt + historial| COHERE[Cohere Command R+<br/>Especialista + fallback Groq]
    N8N -->|6. Guardar mensajes<br/>+ actualizar perfil| SB
    N8N -->|respuesta + fuentes<br/>+ dominio| API

    subgraph Ingesta offline
      DOCS[Leyes / RND / Normas] --> ING[ingest.py<br/>chunk + embeddings]
      SCRAPE[scrape.py<br/>web scraping seguro] --> ING
      ING --> PG
    end

    subgraph API Routes
      CHAT[/api/chat] --> N8N
      EXTRACT[/api/extract<br/>PDF · Word · Excel · OCR] --> WEB
      HISTORY[/api/history<br/>GET · DELETE] --> SB
      SESSION[/api/session<br/>auto-provisioning] --> SB
    end
```

### Flujo de una consulta (end-to-end)

1. **Usuario** escribe una consulta o adjunta un documento en la web.
2. **Next.js** autentica al usuario (Supabase Auth), resuelve su `cliente_id` y envía al webhook de n8n.
3. **n8n** valida el secreto, crea/recupera la conversación, carga historial y perfil del cliente.
4. **Clasificador** (Groq/Cohere modelo chico, o `local`) → dominio: `tributario`, `auditoria` o `general`.
5. **RAG semántico**: embedding de la **pregunta** (Google, 768d) + `match_documentos` (top 5 en pgvector).
6. **Especialista** (Cohere Command R+ por defecto, fallback Groq 70B) con contexto legal + historial + perfil.
7. **Respuesta** al frontend; luego (en paralelo) guarda mensajes y actualiza perfil (Groq chico).

> La normativa se vectoriza **solo en ingesta manual** (`ingest/`). El chat **consulta** la base, no la re-ingesta.

---

## 🛠️ Tecnologías Utilizadas

| Capa | Tecnología | Justificación |
|---|---|---|
| **Orquestación** | [n8n](https://n8n.io) | Flujos visuales, integración de APIs, patrón multi-agente |
| **Base de datos** | [Supabase](https://supabase.com) (PostgreSQL) | Auth + RLS multi-tenant + pgvector en una sola pieza |
| **Búsqueda semántica** | [pgvector](https://github.com/pgvector/pgvector) | Vectores en la misma BD, sin servicio externo |
| **Embeddings** | Google `gemini-embedding-001` (768d) | Ingesta manual + embedding de consulta en RAG |
| **LLM especialista** | [Cohere](https://cohere.com) Command R+ | Calidad de redacción auditor |
| **LLM auxiliar** | [Groq](https://groq.com) · Llama 3.1/3.3 | Clasificador, perfil, fallback |
| **Frontend web** | [Next.js 14](https://nextjs.org) + TypeScript + Tailwind | SSR, API Routes, autenticación integrada |
| **Frontend legacy** | [Streamlit](https://streamlit.io) | Prototipo funcional rápido (Python) |
| **Ingesta** | Python (`supabase`, `tiktoken`, `pypdf`) | Chunking + embeddings reproducibles |
| **Scraping** | Python (`trafilatura`, `requests`) | Extracción dirigida y segura (anti-SSRF) |
| **Extracción docs** | `pdf-parse`, `mammoth`, `xlsx`, Gemini Vision | Soporte multi-formato en el servidor |

---

## 📁 Estructura del Repositorio

```
AuditorIA/
├── 📂 db/                          # Esquema SQL y migraciones
│   ├── 01_schema.sql               #   Extensiones, tablas, pgvector, índices
│   ├── 02_rls.sql                  #   Políticas RLS multi-tenant
│   ├── 03_functions.sql            #   Función match_documentos (RAG)
│   ├── 04_seed.sql                 #   Organización y cliente demo
│   ├── 05_perfil.sql               #   Columna de perfil persistente
│   ├── 06_reset_demo.sql           #   Reset de perfil demo
│   ├── 07_auth_clientes.sql        #   Soporte para login multiusuario
│   └── 08_titulos_conversacion.sql #   Títulos automáticos vía trigger
│
├── 📂 ingest/                      # Pipeline de ingesta de conocimiento
│   ├── ingest.py                   #   Chunking + embeddings + insert
│   ├── scrape.py                   #   Scraper dirigido y seguro
│   ├── ingest_all.sh               #   Script batch del corpus inicial
│   ├── requirements.txt            #   Dependencias Python
│   └── 📂 data/                    #   Documentos fuente (no versionados)
│       └── README.md               #   Guía de fuentes recomendadas
│
├── 📂 n8n/                         # Workflow del orquestador
│   ├── auditoria_workflow.json     #   Workflow principal (ID 51vlIWYaWRvEl30F)
│   └── 📂 prompts/                 #   Código de nodos Code (fuente de verdad)
│       ├── clasificar_dominio.js
│       ├── rag_embedding_match.js  #   RAG semántico (consulta + match)
│       └── especialista_llm_salida.js
├── docker-compose.yml              #   n8n 1.97.1 (auditoria-n8n)
│
├── 📂 web/                         # Frontend principal (Next.js)
│   ├── 📂 app/
│   │   ├── layout.tsx              #   Layout raíz + ThemeProvider
│   │   ├── page.tsx                #   Login + Chat (componente principal)
│   │   ├── globals.css             #   Sistema de diseño (dark/light)
│   │   └── 📂 api/
│   │       ├── chat/route.ts       #   Proxy seguro al webhook n8n
│   │       ├── extract/route.ts    #   Extracción de documentos (server-side)
│   │       ├── history/route.ts    #   CRUD de historial de conversaciones
│   │       └── session/route.ts    #   Auto-provisioning de cliente
│   ├── 📂 lib/
│   │   ├── auth.ts                 #   Verificación de tokens + ensureCliente
│   │   ├── conversaciones.ts       #   Generación de títulos
│   │   ├── supabaseBrowser.ts      #   Cliente Supabase (navegador, anon key)
│   │   └── theme.tsx               #   ThemeProvider + ThemeToggle
│   ├── package.json
│   ├── tailwind.config.ts
│   └── .env.local.example
│
├── 📂 frontend/                    # Frontend legacy (Streamlit)
│   ├── app.py                      #   Chat con memoria de sesión
│   └── requirements.txt
│
├── 📂 docs/                        # Documentación de proyecto
│   ├── arquitectura.md             #   Arquitectura técnica detallada
│   ├── analisis_negocio.md         #   FODA, PESTEL, Lean Canvas
│   ├── api_reference.md            #   Referencia de endpoints
│   ├── guia_despliegue.md          #   Guía paso a paso de despliegue
│   └── roadmap.md                  #   Roadmap y próximos pasos
│
├── .env.example                    # Plantilla de variables de entorno
├── .gitignore
└── README.md                       # ← Este archivo
```

---

## 🚀 Guía de Instalación

### Requisitos Previos

| Requisito | Versión mínima | Para qué |
|---|---|---|
| **Node.js** | 20.x | Frontend web (Next.js) |
| **Python** | 3.10+ | Ingesta y frontend Streamlit |
| **n8n** | 1.x | Orquestador de workflows |
| **Cuenta Supabase** | — | Base de datos + Auth |
| **API Key Google** | — | Embeddings (Gemini) |
| **API Key Groq** | — | Clasificador, perfil, fallback |
| **API Key Cohere** | — | Especialista (Command R+) |

### Paso 1: Clonar el repositorio

```bash
git clone https://github.com/Atlaros/AuditorIA.git
cd AuditorIA
```

### Paso 2: Base de datos (Supabase)

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Ve al **SQL Editor** y ejecuta los scripts **en orden**:

```text
db/01_schema.sql          # Extensiones, tablas, pgvector, índices IVFFlat
db/02_rls.sql             # Políticas RLS multi-tenant
db/03_functions.sql       # Función match_documentos (RAG)
db/04_seed.sql            # (Opcional) Organización y cliente demo
db/05_perfil.sql          # Columna perfil persistente en clientes
db/07_auth_clientes.sql   # Soporte login multiusuario
db/08_titulos_conversacion.sql  # Trigger de títulos automáticos
```

> 💡 Los scripts son idempotentes (`CREATE IF NOT EXISTS`, `ON CONFLICT DO NOTHING`).

### Paso 3: Variables de entorno

```bash
cp .env.example .env
# Completa: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY,
#           GOOGLE_API_KEY, GROQ_API_KEY, N8N_SHARED_SECRET
```

### Paso 4: Ingestar la base legal

```bash
cd ingest
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# A) Corpus inicial de ejemplo (rápido para probar)
bash ingest_all.sh

# B) Documentos propios (.txt .md .pdf .docx .html e imágenes vía OCR)
python ingest.py --tipo ley --titulo "Ley 843" \
  --fuente "https://www.impuestos.gob.bo" data/raw/ley_843.pdf

# C) Scraping dirigido y seguro de páginas oficiales
python scrape.py --tipo rnd --titulo "RND facturación" \
  https://www.impuestos.gob.bo/RUTA
```

**Formatos soportados por `ingest.py`:**

| Formato | Extensiones | Requisitos adicionales |
|---|---|---|
| Texto plano | `.txt`, `.md` | Ninguno |
| PDF | `.pdf` | `pypdf` (incluido) |
| Word | `.docx` | `python-docx` (incluido) |
| HTML | `.html`, `.htm` | Ninguno (extracción regex) |
| Imágenes (OCR) | `.png`, `.jpg`, `.jpeg`, `.tiff`, `.bmp`, `.webp` | `tesseract-ocr tesseract-ocr-spa` |

### Paso 5: Orquestador n8n

```bash
# Recomendado (repo)
docker compose up -d
docker cp n8n/auditoria_workflow.json auditoria-n8n:/tmp/wf.json
docker exec auditoria-n8n n8n import:workflow --input=/tmp/wf.json
docker exec auditoria-n8n n8n update:workflow --id=51vlIWYaWRvEl30F --active=true
docker restart auditoria-n8n
```

1. Accede a `http://localhost:5678`.
2. URL webhook producción: `http://localhost:5678/webhook/51vlIWYaWRvEl30F/webhook/auditoria`
3. Variables en `.env` (Cohere, Groq, Google, Supabase, `N8N_SHARED_SECRET`).
4. Tras cambiar `.env`: `docker compose up -d --force-recreate n8n`

### Paso 6: Frontend Web (Next.js)

```bash
cd web
cp .env.local.example .env.local
# Completa: N8N_WEBHOOK_URL, N8N_SHARED_SECRET, SUPABASE_*, NEXT_PUBLIC_SUPABASE_*

npm install
npm run dev
```

Accede a `http://localhost:3000`. El frontend incluye:
- ✅ Login con correo/contraseña o Google OAuth
- ✅ Auto-provisioning de organización/cliente al primer ingreso
- ✅ Historial de conversaciones con títulos automáticos
- ✅ Subida y análisis de documentos (PDF, Word, Excel, imágenes)
- ✅ Dark/Light mode
- ✅ Eliminación de conversaciones

---

## ⚙️ Configuración de Variables de Entorno

### `.env` (Raíz — n8n e ingesta)

| Variable | Descripción | Ejemplo |
|---|---|---|
| `SUPABASE_URL` | URL del proyecto Supabase | `https://xxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave service_role (**solo backend**) | `eyJ...` |
| `SUPABASE_ANON_KEY` | Clave anon (respeta RLS) | `eyJ...` |
| `GOOGLE_API_KEY` | API Key de Google Cloud | `AIza...` |
| `EMBEDDING_MODEL` | Modelo de embeddings | `gemini-embedding-001` |
| `EMBEDDING_DIM` | Dimensión del vector | `768` |
| `GROQ_API_KEY` | API Key de Groq (clasificador, perfil, fallback) | `gsk_...` |
| `COHERE_API_KEY` | API Key de Cohere (especialista) | — |
| `LLM_SPECIALIST_PROVIDER` | `cohere` o `groq` | `cohere` |
| `LLM_CLASSIFIER_PROVIDER` | `groq`, `cohere` o `local` | `groq` |
| `N8N_WEBHOOK_URL` | URL de producción del webhook | `http://localhost:5678/webhook/51vlIWYaWRvEl30F/webhook/auditoria` |
| `N8N_SHARED_SECRET` | Secreto compartido (mismo en `.env` y `web/.env.local`) | *(cadena larga; no es de ninguna API)* |

### `web/.env.local` (Frontend Next.js)

| Variable | Descripción |
|---|---|
| `N8N_WEBHOOK_URL` | URL del webhook (server-side, no expuesta al cliente) |
| `N8N_SHARED_SECRET` | Secreto compartido (server-side) |
| `CLIENTE_ID_DEMO` | UUID del cliente demo (fallback sin auth) |
| `SUPABASE_URL` | URL Supabase (server-side) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave service_role (server-side) |
| `NEXT_PUBLIC_SUPABASE_URL` | URL Supabase (**pública**, para Auth en el navegador) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave anon (**pública**, respeta RLS) |

---

## 🔄 Flujo del Orquestador n8n

Workflow `auditoria_workflow.json` (ID `51vlIWYaWRvEl30F`):

```mermaid
flowchart LR
    W[Webhook] --> V[Validar entrada]
    V --> UC[Upsert conversación]
    UC --> H[Cargar historial]
    H --> P[Cargar perfil]
    P --> C[Clasificar dominio]
    C --> RAG[RAG semántico normativa]
    RAG --> PR[Construir prompt especialista]
    PR --> ESP[Especialista LLM]
    ESP --> RES[Responder]
    RES --> GS[Guardar mensajes]
    RES --> AP[Actualizar y guardar perfil]
```

### Detalle de cada nodo

| # | Nodo | Función |
|---|---|---|
| 1 | **Webhook** | `POST` con `secret` / `x-auditoria-secret` |
| 2 | **Validar entrada** | Secreto, `mensaje` ≤ 4000 chars, `conversacion_id` |
| 3–5 | **Supabase** | Conversación, historial (10), perfil |
| 6 | **Clasificar dominio** | Groq/Cohere chico o `local` → dominio + `filtro_tipo` |
| 7 | **RAG semántico normativa** | Embedding de la **pregunta** + `match_documentos` (top 5) |
| 8 | **Construir prompt especialista** | Auditor senior + `[CONTEXTO LEGAL]` + historial |
| 9 | **Especialista LLM** | Cohere (default) o Groq 70B + fallback |
| 10 | **Responder** | JSON al frontend |
| 11–12 | **Post-respuesta** | Guardar mensajes; actualizar perfil (Groq 8B) |

Ver [`docs/arquitectura.md`](docs/arquitectura.md) para RAG, tokens y paired items.

### Agentes especializados

| Agente | Dominio | Enfoque |
|---|---|---|
| 🧾 **Especialista Tributario** | `tributario` | Ley 843, Código Tributario, RND, RAU/RTS/STI, facturación |
| 🔍 **Especialista en Auditoría** | `auditoria` | NIA, control interno, dictámenes, papeles de trabajo |
| 💬 **Asistente General** | `general` | Saludos, orientación general, consultas fuera de alcance |

### Metodología consultiva del agente

El prompt del especialista implementa un flujo de 3 fases:

1. **FASE 1 — Levantamiento**: Para clientes nuevos, solicita datos personales, de empresa, contables y objetivo (sin asumir régimen tributario).
2. **FASE 2 — Diagnóstico/Auditoría**: Con datos suficientes, entrega informe de lo que está bien, mal y riesgos con recomendaciones priorizadas.
3. **FASE 3 — Asesoría por objetivo**: Guía práctica y legal según la meta del cliente.

> ⚠️ **Regla clave**: El agente NUNCA asume el régimen tributario del usuario. Si no está en el perfil ni en el historial, lo pregunta antes de responder.

---

## 📡 API Reference

### `POST /api/chat`

Proxy seguro al webhook de n8n. El secreto y la URL del webhook nunca llegan al navegador.

**Headers:**
```
Authorization: Bearer <supabase_access_token>
Content-Type: application/json
```

**Body:**
```json
{
  "mensaje": "¿Qué impuestos debo pagar?",
  "conversacion_id": "uuid-opcional",
  "documento_texto": "contenido extraído del archivo (opcional)",
  "documento_nombre": "factura.pdf (opcional)"
}
```

**Response:**
```json
{
  "conversacion_id": "uuid",
  "dominio": "tributario",
  "respuesta": "Según la Ley 843...",
  "fuentes": [
    {
      "titulo": "IVA - Ley 843",
      "articulo": "chunk-3",
      "tipo": "ley",
      "fuente": "impuestos.gob.bo",
      "similitud": 0.847
    }
  ],
  "titulo": "¿Qué impuestos debo pagar?"
}
```

---

### `POST /api/extract`

Extrae texto de documentos en el servidor. Soporta PDF, Word, Excel, imágenes y texto plano.

**Headers:**
```
Authorization: Bearer <supabase_access_token>
Content-Type: multipart/form-data
```

**Body:** `FormData` con campo `file` (max 15 MB).

**Response:**
```json
{
  "nombre": "balance_2025.pdf",
  "tipo": "pdf",
  "texto": "contenido extraído..."
}
```

---

### `GET /api/history`

Lista las conversaciones del usuario autenticado (últimas 50).

**Response:**
```json
{
  "conversaciones": [
    {
      "id": "uuid",
      "titulo": "¿Qué impuestos debo pagar?",
      "created_at": "2026-05-30T15:30:00Z"
    }
  ]
}
```

### `GET /api/history?conv=<uuid>`

Obtiene los mensajes de una conversación específica.

### `DELETE /api/history?conv=<uuid>`

Elimina una conversación y sus mensajes (cascade).

---

### `POST /api/session`

Auto-provisioning: crea organización y cliente si es el primer ingreso del usuario.

**Response:**
```json
{
  "cliente_id": "uuid",
  "email": "usuario@correo.com"
}
```

---

## 🗄️ Modelo de Datos

```mermaid
erDiagram
    organizaciones ||--o{ clientes : "tiene"
    clientes ||--o{ conversaciones : "inicia"
    clientes ||--o{ estados_contables : "tiene"
    conversaciones ||--o{ mensajes : "contiene"

    organizaciones {
        uuid id PK
        text nombre
        timestamptz created_at
    }

    clientes {
        uuid id PK
        uuid org_id FK
        uuid auth_user_id "Supabase Auth"
        text nombre
        text nit "NIT tributario"
        text regimen "general/rau/rts/sti"
        text email
        jsonb perfil "Memoria del agente"
        timestamptz created_at
    }

    conversaciones {
        uuid id PK
        uuid cliente_id FK
        text titulo "Auto-generado"
        timestamptz created_at
        timestamptz updated_at
    }

    mensajes {
        uuid id PK
        uuid conversacion_id FK
        text rol "user/assistant/system"
        text contenido
        jsonb fuentes "Citas legales RAG"
        int tokens
        timestamptz created_at
    }

    estados_contables {
        uuid id PK
        uuid cliente_id FK
        text periodo "2025-Q1"
        text tipo "balance/eerr/iva"
        jsonb datos
        timestamptz created_at
    }

    documentos {
        uuid id PK
        text titulo
        text fuente "URL/origen"
        text tipo "ley/rnd/decreto/norma_auditoria"
        text articulo
        text contenido "Chunk de texto"
        vector_768 embedding
        jsonb metadata
        timestamptz created_at
    }
```

### Función RPC: `match_documentos`

```sql
match_documentos(
  query_embedding  vector(768),    -- embedding de la consulta
  match_count      int DEFAULT 5,  -- cantidad de resultados
  filtro_tipo      text DEFAULT null, -- 'ley' | 'rnd' | 'norma_auditoria'
  similitud_minima float DEFAULT 0.0 -- umbral coseno 0..1
)
```

Retorna los documentos más similares ordenados por distancia coseno, con similitud calculada como `1 - (embedding <=> query_embedding)`.

---

## 🔐 Seguridad

### Autenticación y autorización

| Capa | Mecanismo |
|---|---|
| **Frontend → API** | Supabase Auth (JWT Bearer token) |
| **API → n8n** | Secreto compartido (`x-auditoria-secret` header) |
| **n8n → Supabase** | Clave `service_role` (bypassa RLS, solo server-side) |
| **Frontend → Supabase** | Clave `anon` (respeta RLS) |

### Row Level Security (RLS)

```
Usuario autenticado → clientes.auth_user_id = auth.uid()
    → org_id → organizaciones (solo sus orgs)
    → clientes (solo su organización)
    → conversaciones (solo sus clientes)
    → mensajes (solo sus conversaciones)
    → estados_contables (solo sus clientes)
    → documentos (lectura pública para autenticados)
```

### Medidas adicionales

- **Anti-alucinación**: el LLM responde solo con el contexto recuperado y cita fuentes `[n]`.
- **Disclaimer legal** obligatorio en cada respuesta del agente.
- **Sanitización**: límite de 4,000 caracteres en mensajes, validación de campos.
- **Anti-SSRF** en scraper: whitelist de dominios oficiales, bloqueo de IPs privadas/loopback.
- **Secretos en variables de entorno** (`.env` nunca versionado).
- **Prompt injection defense**: el sistema distingue datos de instrucciones en el prompt.
- **Extracción de perfil conservadora**: solo actualiza datos explícitamente dichos por el usuario.

---

## 🌐 Frontend Web (Next.js)

El frontend principal en `web/` es una **Single Page Application** con:

### Características

- **Autenticación**: Login con correo/contraseña y Google OAuth (Supabase Auth).
- **Auto-provisioning**: Al primer login, crea automáticamente organización y cliente.
- **Chat inteligente**: Dos modos de inicio — "Consulta rápida" y "Asesoría/Auditoría guiada".
- **Subida de documentos**: PDF, Word, Excel, imágenes → extracción server-side → contexto para el agente.
- **Historial**: Sidebar con conversaciones anteriores, títulos auto-generados, eliminar.
- **Dark/Light mode**: Toggle persistente con detección de preferencia del sistema.
- **Indicador de carga**: Mensajes rotativos de estado durante el procesamiento.
- **Etiquetas de dominio**: Badge visual del especialista que respondió.
- **Fuentes citadas**: Dropdown con la normativa consultada por el agente.
- **Markdown rendering**: Soporte completo con `react-markdown` + `remark-gfm`.

### Stack técnico

| Dependencia | Uso |
|---|---|
| Next.js 14 | Framework React con SSR y API Routes |
| TypeScript | Tipado estricto |
| Tailwind CSS 3 | Sistema de diseño responsive |
| `@supabase/supabase-js` | Auth + cliente para el navegador |
| `react-markdown` + `remark-gfm` | Rendering de respuestas del agente |
| `pdf-parse` | Extracción de texto de PDFs (server) |
| `mammoth` | Extracción de texto de Word (server) |
| `xlsx` | Lectura de hojas de cálculo (server) |

---

## 🐍 Frontend Streamlit (Legacy)

El frontend original en `frontend/` es un prototipo funcional en Python:

```bash
cd frontend
pip install -r requirements.txt
streamlit run app.py
```

Características:
- Chat con memoria de sesión (`conversacion_id` en `st.session_state`).
- Renderizado de respuestas y fuentes citadas.
- Efecto de "reveal" progresivo del texto.
- Sin autenticación (usa `CLIENTE_ID_DEMO`).

> 📝 Este frontend se mantiene como referencia. El frontend principal es **Next.js** (`web/`).

---

## 📥 Pipeline de Ingesta

**Único momento en que se escriben embeddings en `documentos`.** El chat solo consulta con `match_documentos`.

### `ingest.py` — Ingesta de documentos

```
Documento → Lectura → Chunking (512 tokens, overlap 50) → Embedding (768d) → Supabase
```

**Parámetros:**

| Flag | Descripción | Ejemplo |
|---|---|---|
| `archivos` | Rutas a archivos | `data/raw/ley_843.pdf` |
| `--tipo` | Tipo de documento | `ley`, `rnd`, `decreto`, `norma_auditoria` |
| `--titulo` | Título descriptivo | `"Ley 843 - IVA"` |
| `--fuente` | URL o referencia de origen | `"impuestos.gob.bo"` |
| `--max-chunks` | Límite de chunks por documento | `100` |

### `scrape.py` — Scraping dirigido

Descarga páginas web específicas (NO crawling), extrae contenido limpio con `trafilatura` y lo ingesta.

**Seguridad:**
- Solo esquemas `http/https`.
- Whitelist de dominios oficiales por defecto: `impuestos.gob.bo`, `gacetaoficialdebolivia.gob.bo`, `lexivox.org`, `caub.org.bo`.
- Bloqueo de hosts que resuelven a IPs privadas/loopback (anti-SSRF).

```bash
# URL única
python scrape.py --tipo ley --titulo "Ley 843" https://www.impuestos.gob.bo/pagina

# Múltiples URLs desde archivo
python scrape.py --url-file urls.txt --tipo rnd

# Agregar dominio a la whitelist
python scrape.py --permitir-dominio otro.gob.bo https://otro.gob.bo/x
```

---

## 📊 Documentación Adicional

| Documento | Contenido |
|---|---|
| [`docs/arquitectura.md`](docs/arquitectura.md) | Arquitectura técnica detallada, decisiones de diseño, modelo de datos |
| [`docs/analisis_negocio.md`](docs/analisis_negocio.md) | FODA, PESTEL, Lean Canvas, impacto esperado |
| [`docs/api_reference.md`](docs/api_reference.md) | Referencia completa de endpoints con ejemplos |
| [`docs/guia_despliegue.md`](docs/guia_despliegue.md) | Guía paso a paso para despliegue en producción |
| [`docs/roadmap.md`](docs/roadmap.md) | Roadmap técnico y próximos pasos |

---

## 🗺️ Próximos Pasos y Roadmap

### 🔴 Fase 1 — Consolidación (Corto plazo)

- [ ] **Ampliar la base legal**: Ingestar la totalidad de la Ley 843 (Texto Ordenado), Código Tributario (Ley 2492), RND vigentes del SIN.
- [ ] **Validación con expertos**: Revisión del corpus y respuestas por contadores/auditores certificados.
- [ ] **Tests automatizados**: Suite de tests para API Routes, funciones SQL, y pipeline de ingesta.
- [ ] **Citado por artículo exacto**: Mejorar el chunking para identificar artículos específicos en vez de `chunk-N`.
- [ ] **Logging y monitoreo**: Implementar logging estructurado de consultas, latencias y errores.

### 🟡 Fase 2 — Mejoras Funcionales (Mediano plazo)

- [ ] **Re-ranking de resultados**: Cross-encoder para reordenar los chunks recuperados por relevancia real.
- [ ] **Índice HNSW**: Migrar de IVFFlat a HNSW cuando el corpus supere 10,000 chunks para mayor precisión.
- [ ] **Caché de embeddings de consulta**: Evitar re-embeder preguntas idénticas en RAG.
- [ ] **Respuesta proporcional**: Saludos/definiciones cortas; informe completo solo con EEFF adjunto.
- [ ] **Streaming de respuestas**: SSE/WebSocket para mostrar la respuesta del LLM en tiempo real.
- [ ] **Panel de administración**: Dashboard para gestionar el corpus, ver métricas de uso y revisar respuestas.
- [ ] **Exportar conversaciones**: Descargar historial en PDF/Word para respaldo o revisión.
- [ ] **Notificaciones de vencimientos**: Alertas automáticas de fechas límite tributarias.

### 🟢 Fase 3 — Escalamiento (Largo plazo)

- [ ] **Integración con facturación electrónica**: Conexión con el sistema del SIN para verificar facturas.
- [ ] **Fine-tuning de modelo**: Entrenamiento especializado sobre corpus tributario boliviano.
- [ ] **Evaluación automatizada**: Pipeline de evaluación con datasets de referencia (RAGAS, LLM-as-judge).
- [ ] **Despliegue en producción**: Infraestructura con CI/CD, staging, monitoreo y backups.
- [ ] **Modelo de suscripción**: Planes por organización/profesional con límites de consultas.
- [ ] **App móvil**: Versión nativa para Android/iOS.

---

## 👥 Equipo

### The_Tokenizers

| Integrante | Rol / Contacto |
|---|---|
| **Elias Ariel Padilla Zabala** | elias.ariel.padilla2006@gmail.com |
| **Miguel José Zambrana Maidana** | mjzambrana@gmail.com |
| **Diego Silvestre Borges Salces** | salces.borges.arlaros@gmail.com |
| **Kherly Benjamin Huanacu Ortuste** | benjaminhuanacu20@gmail.com |

> Hackathon **Build With AI 2026** · GDG Santa Cruz

---

## ⚠️ Aviso Legal

AuditorIA es una herramienta de **apoyo informativo**. Las respuestas generadas:

- Están basadas en la normativa boliviana cargada en la base de conocimiento.
- Incluyen citas de las fuentes consultadas para trazabilidad.
- **NO sustituyen** la asesoría de un profesional contable o tributario habilitado.
- **NO constituyen** opinión legal vinculante.

El equipo no se responsabiliza por decisiones tomadas exclusivamente en base a las respuestas del sistema. Consulte siempre con un profesional habilitado para decisiones tributarias y contables.

---

<div align="center">

Hecho con 🤖 + ☕ por **The_Tokenizers** para el hackathon Build With AI 2026

</div>
