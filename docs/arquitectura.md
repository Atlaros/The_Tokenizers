# Arquitectura técnica — AuditorIA

## Visión general

AuditorIA es un sistema RAG orquestado por **n8n** que conecta un frontend de chat con dos
"vistas" lógicas de datos sobre **Supabase/PostgreSQL**:

1. **Datos del cliente** (transaccional): clientes, conversaciones, mensajes, estados contables.
2. **Base de conocimiento vectorial** (`pgvector`): chunks de la normativa boliviana + embeddings.

> Decisión: consolidar ambas en un único Supabase reduce piezas en producción y simplifica el
> despliegue para el MVP, manteniendo aislamiento lógico por tablas y RLS.

## Componentes

### 1. Frontend (Streamlit) — `frontend/app.py`
- Envía `POST` al webhook de n8n: `{ cliente_id, conversacion_id?, mensaje, secret }`.
- Mantiene la sesión (memoria) reenviando `conversacion_id` en cada turno.
- Renderiza `respuesta`, el agente que respondió (`dominio`) y las `fuentes` (citas legales).

### 2. Orquestador multi-agente (n8n) — `n8n/auditoria_workflow.json`

Patrón **Router → Especialistas**: un agente clasificador decide el dominio y delega en el
especialista correspondiente, que recupera y responde sobre su parte del conocimiento.

| Paso | Nodo | Agente / Función |
|---|---|---|
| 1 | Webhook | Recibe la consulta vía HTTPS |
| 2 | Validar entrada | Verifica secreto, sanitiza y garantiza `conversacion_id` estable |
| 3 | Upsert conversacion | Crea/asegura la conversación en Supabase (idempotente) |
| 4 | Cargar historial | Trae los últimos 10 turnos → **memoria conversacional** |
| 5 | **Agente Clasificador** | LLM (Groq, JSON mode) → `dominio`: tributario \| auditoria \| general |
| 6 | Enrutar dominio | Mapea el dominio a `filtro_tipo` para el retrieval |
| 7 | Embedding consulta | Google `text-embedding-004` (768d) |
| 8 | Match documentos | RPC `match_documentos` filtrado por dominio (pgvector) |
| 9 | Construir prompt especialista | system + **historial** + consulta actual (ROL·CONTEXTO·RESTRICCIONES·FORMATO) |
| 10 | **Agente Especialista** | Groq Llama 3.3 70B genera la respuesta del dominio |
| 11 | Guardar mensajes | Persiste turno usuario + asistente (+ fuentes) en Supabase |
| 12 | Formatear salida | Empaqueta `conversacion_id` + `respuesta` + `fuentes` + `dominio` |
| 13 | Responder | Devuelve JSON al frontend |

**Agentes especializados:**
- `Especialista Tributario` — Ley 843, Código Tributario, RND, RAU/RTS/STI.
- `Especialista Auditoría` — normas de auditoría (NIA), control interno, dictámenes.
- `Agente General` — saludos y consultas fuera de alcance.

**Memoria conversacional:** cada turno se persiste en `mensajes` y se recarga en la siguiente
consulta, inyectándose como turnos previos en el prompt. Así el modelo mantiene coherencia,
entiende el contexto y **no repite** respuestas. El frontend reutiliza el `conversacion_id`
devuelto para continuar la misma sesión.

> Diseño *right-sized*: 2 llamadas LLM (router + especialista) + 1 retrieval. Demuestra
> multi-agente real sin la latencia/costo/fragilidad de orquestar N agentes en un MVP.

### 3. Base de datos (Supabase)
- `db/01_schema.sql`: tablas + extensión `vector` + índice IVFFlat.
- `db/02_rls.sql`: RLS multi-tenant por `org_id` vía `auth_user_id`.
- `db/03_functions.sql`: `match_documentos(query_embedding, match_count, filtro_tipo, similitud_minima)`.

### 4. Ingesta (`ingest/ingest.py`)
- Lee `.txt/.md/.pdf` → chunk de 512 tokens (overlap 50) → embedding → `insert` por lotes.

## Modelo de datos (resumen)

```
organizaciones ─< clientes ─< conversaciones ─< mensajes
                      └─< estados_contables
documentos(embedding vector(768))   # base de conocimiento compartida
```

## Decisiones clave

- **Embeddings con Google, chat con Groq**: Groq no expone API de embeddings; se separan responsabilidades.
- **Dimensión 768** atada a `text-embedding-004`. Si se cambia de modelo, actualizar `EMBEDDING_DIM`,
  el tipo `vector(n)` en SQL y reindexar.
- **Service role solo server-side**: n8n e ingesta bypassan RLS; el frontend usa `anon` + Auth.

## Mejoras futuras

- Re-ranking de resultados, citado por artículo exacto, caché de embeddings.
- Índice HNSW (mayor precisión) cuando crezca el corpus.
- Auth de usuarios en el frontend y persistencia completa de conversaciones.
