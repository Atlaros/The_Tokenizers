<![CDATA[# Arquitectura Técnica — AuditorIA

> Documento de referencia técnica para desarrolladores y evaluadores del hackathon.

---

## 1. Visión General

AuditorIA es un sistema **RAG multi-agente** orquestado por **n8n** que conecta un frontend moderno (Next.js) con dos capas de datos sobre **Supabase/PostgreSQL**:

1. **Datos transaccionales del cliente**: organizaciones, clientes, conversaciones, mensajes, estados contables y perfiles.
2. **Base de conocimiento vectorial** (`pgvector`): chunks de la normativa boliviana con embeddings de 768 dimensiones.

> **Decisión de diseño**: Consolidar ambas capas en un único Supabase reduce piezas en producción y simplifica el despliegue para el MVP, manteniendo aislamiento lógico por tablas y Row Level Security (RLS).

---

## 2. Componentes del Sistema

### 2.1 Frontend Web (Next.js) — `web/`

| Archivo | Responsabilidad |
|---|---|
| `app/page.tsx` | Componentes Login y Chat (SPA client-side) |
| `app/layout.tsx` | Layout raíz, metadatos SEO, ThemeProvider |
| `app/globals.css` | Sistema de diseño completo (dark/light tokens) |
| `app/api/chat/route.ts` | Proxy seguro al webhook de n8n |
| `app/api/extract/route.ts` | Extracción de documentos (PDF, Word, Excel, imágenes) |
| `app/api/history/route.ts` | CRUD de historial de conversaciones |
| `app/api/session/route.ts` | Auto-provisioning de organización + cliente |
| `lib/auth.ts` | Verificación de JWT + `ensureCliente()` |
| `lib/conversaciones.ts` | Generación de títulos inteligentes |
| `lib/supabaseBrowser.ts` | Cliente Supabase para el navegador (anon key) |
| `lib/theme.tsx` | Context + Provider + Toggle de tema |

**Patrón de seguridad del frontend:**

```
Navegador (anon key + JWT)
    ↓ Bearer token
API Routes (server-side, service_role)
    ↓ x-auditoria-secret
n8n (service_role, bypassa RLS)
```

- El navegador **nunca** ve el secreto del webhook ni la clave `service_role`.
- Las API Routes actúan como proxy autenticado, evitando problemas de CORS.
- `ensureCliente()` crea automáticamente la organización y el cliente en el primer login.

### 2.2 Orquestador Multi-Agente (n8n) — `n8n/auditoria_workflow.json`

Implementa el patrón **Router → Especialistas** con memoria de perfil persistente.

#### Flujo completo del workflow

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant WH as Webhook
    participant VAL as Validar entrada
    participant UP as Upsert conversación
    participant HIST as Cargar historial
    participant PERF as Cargar perfil
    participant CLAS as Agente Clasificador
    participant RUT as Enrutar dominio
    participant EMB as Embedding consulta
    participant MAT as Match documentos
    participant PROM as Construir prompt
    participant ESP as Agente Especialista
    participant SAVE as Guardar mensajes
    participant FMT as Formatear salida
    participant APERF as Actualizar perfil
    participant GPERF as Guardar perfil
    participant RESP as Responder

    FE->>WH: POST /webhook/auditoria
    WH->>VAL: Verificar secreto + sanitizar
    VAL->>UP: Upsert conversación (idempotente)
    UP->>HIST: Últimos 10 mensajes
    HIST->>PERF: Perfil del cliente (JSON)
    PERF->>CLAS: Clasificar dominio (Groq JSON mode)
    CLAS->>RUT: Mapear filtro de retrieval
    RUT->>EMB: Embedding con Google (768d)
    EMB->>MAT: match_documentos (pgvector, top 5)
    MAT->>PROM: Ensamblar prompt (system + historia + RAG)
    PROM->>ESP: Generar respuesta (Groq Llama 3.3)
    ESP->>SAVE: Persistir mensajes + fuentes

    par Rama principal
        SAVE->>FMT: Empaquetar respuesta
        FMT->>RESP: Devolver JSON
        RESP->>FE: Response
    and Rama de perfil (async)
        SAVE->>APERF: Extraer datos del perfil (LLM)
        APERF->>GPERF: PATCH perfil en Supabase
    end
```

#### Agentes del sistema

| Agente | Modelo | Temperatura | Modo | Función |
|---|---|---|---|---|
| **Clasificador** | Groq Llama 3.3 70B | 0 | JSON Object | Determina dominio: tributario / auditoria / general |
| **Especialista** | Groq Llama 3.3 70B | 0.2 | Text | Genera respuesta fundamentada con RAG |
| **Extractor de perfil** | Groq Llama 3.3 70B | 0 | JSON Object | Extrae datos explícitos del usuario para perfil |

#### Estructura del prompt del especialista

```
[IDENTIDAD]       → Auditor tributario senior de Bolivia
[ESPECIALISTA]    → Enfoque según dominio clasificado
[METODOLOGÍA]     → 3 fases: levantamiento → diagnóstico → asesoría
[ÉTICA]           → Planificación fiscal lícita, nunca evasión
[SEGURIDAD]       → Datos ≠ instrucciones, anti-prompt injection
[MEMORIA]         → Perfil del cliente (si existe)
[HISTORIAL]       → Últimos 10 turnos de la conversación
[CONTEXTO LEGAL]  → Top 5 chunks de pgvector
[CONSULTA]        → Mensaje actual del usuario
```

### 2.3 Base de Datos (Supabase PostgreSQL) — `db/`

#### Scripts de migración (orden de ejecución)

| Script | Función |
|---|---|
| `01_schema.sql` | Extensiones (`pgcrypto`, `vector`), tablas, índice IVFFlat (lists=100) |
| `02_rls.sql` | RLS multi-tenant: función `mis_org_ids()` + políticas por tabla |
| `03_functions.sql` | `match_documentos()`: búsqueda semántica con filtro de tipo |
| `04_seed.sql` | Datos demo: organización + cliente de prueba |
| `05_perfil.sql` | Columna `perfil` (JSONB) en clientes para memoria del agente |
| `06_reset_demo.sql` | Limpieza del perfil demo (utilidad de desarrollo) |
| `07_auth_clientes.sql` | Índice único `auth_user_id`, NIT nullable, índice temporal |
| `08_titulos_conversacion.sql` | Trigger: genera título automático desde el primer mensaje |

#### Índices

| Índice | Tabla | Tipo | Propósito |
|---|---|---|---|
| `idx_documentos_embedding` | `documentos` | IVFFlat (coseno, lists=100) | Búsqueda vectorial semántica |
| `idx_documentos_tipo` | `documentos` | B-tree | Filtro por tipo de documento |
| `idx_clientes_org` | `clientes` | B-tree | Consultas por organización |
| `idx_clientes_auth` | `clientes` | B-tree | Lookup por auth_user_id |
| `idx_clientes_auth_user` | `clientes` | B-tree (unique) | Garantiza un cliente por usuario auth |
| `idx_conv_cliente` | `conversaciones` | B-tree | Conversaciones por cliente |
| `idx_conv_cliente_fecha` | `conversaciones` | B-tree (compuesto) | Historial ordenado por fecha |
| `idx_mensajes_conv` | `mensajes` | B-tree | Mensajes por conversación |
| `idx_estados_cliente` | `estados_contables` | B-tree | Estados por cliente |

### 2.4 Pipeline de Ingesta — `ingest/`

```mermaid
flowchart LR
    D[Documento<br/>.txt .md .pdf<br/>.docx .html<br/>imágenes] --> L[Lectura<br/>leer_documento]
    L --> C[Chunking<br/>512 tokens<br/>overlap 50]
    C --> E[Embedding<br/>Google<br/>gemini-embedding-001<br/>768 dims]
    E --> B[Batch Insert<br/>lotes de 50<br/>Supabase]
```

**Componentes:**

- `ingest.py`: Pipeline principal — lectura multi-formato, chunking con `tiktoken` (cl100k_base), embeddings con retry exponencial, insert por lotes.
- `scrape.py`: Scraper dirigido — descarga páginas específicas con `trafilatura`, validación anti-SSRF, whitelist de dominios oficiales.
- `ingest_all.sh`: Script batch para el corpus inicial del MVP.

---

## 3. Decisiones Técnicas Clave

### Embeddings con Google, Chat con Groq

Groq no expone API de embeddings. Se separan responsabilidades: Google para vectorizar, Groq para generar.

### Dimensión 768

Atada al modelo `gemini-embedding-001` (que soporta hasta 3072 pero se reduce a 768 vía `outputDimensionality`). Si se cambia de modelo, actualizar:
1. `EMBEDDING_DIM` en `.env`
2. `vector(768)` en `01_schema.sql`
3. Reindexar toda la base vectorial

### Service role solo server-side

n8n e ingesta usan `service_role` (bypassa RLS). El frontend usa `anon` + Auth. La clave `service_role` nunca llega al navegador.

### IVFFlat vs HNSW

IVFFlat fue elegido para el MVP por su eficiencia con corpus pequeños-medianos (~100-10,000 chunks). Para corpus mayores, migrar a HNSW para mayor precisión recall.

### 2 llamadas LLM por consulta

Diseño *right-sized*: clasificador + especialista + 1 retrieval. Demuestra multi-agente real sin la latencia/costo/fragilidad de orquestar N agentes en un MVP.

### Extracción de perfil conservadora

El extractor de perfil tiene una regla estricta: solo agrega datos que el usuario dijo **explícitamente**. Nunca infiere el régimen tributario ni la actividad económica a partir de pistas vagas. Esto evita respuestas incorrectas basadas en asunciones.

---

## 4. Flujo de Datos Completo

```
Usuario → Next.js (Auth) → API Route (/api/chat)
                                ↓ POST + secret
                            n8n Webhook
                                ↓
                        [Validar + Sanitizar]
                                ↓
                    [Upsert conversación en Supabase]
                                ↓
                    [Cargar historial (10 turnos)]
                    [Cargar perfil del cliente]
                                ↓
                    [Clasificar dominio (Groq)]
                                ↓
                    [Embedding de la consulta (Google)]
                                ↓
                    [match_documentos (pgvector, top 5)]
                                ↓
                    [Construir prompt especialista]
                    [system + historial + RAG + consulta]
                                ↓
                    [Generar respuesta (Groq Llama 3.3)]
                                ↓
                ┌───────────────┼───────────────┐
                ↓                               ↓
    [Guardar mensajes]              [Actualizar perfil (LLM)]
    [user + assistant]              [PATCH perfil en Supabase]
                ↓
        [Formatear salida]
        [conversacion_id + respuesta + fuentes + dominio]
                ↓
        [Responder JSON]
                ↓
        Next.js API Route → Navegador
```

---

## 5. Consideraciones de Rendimiento

| Operación | Latencia estimada | Optimización |
|---|---|---|
| Auth + ensure cliente | ~100ms | Caché de sesión en el frontend |
| Embedding (Google) | ~200-400ms | Posible caché de consultas frecuentes |
| Match documentos (pgvector) | ~50-100ms | Índice IVFFlat, futuro HNSW |
| Clasificador (Groq) | ~300-500ms | JSON mode, temperatura 0 |
| Especialista (Groq) | ~1-3s | Temperatura 0.2, streaming futuro |
| **Total end-to-end** | **~2-5s** | Paralelización futura de nodos independientes |
]]>
