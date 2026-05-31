# Referencia de API — AuditorIA

> Documentación completa de los endpoints del backend de AuditorIA (Next.js API Routes).

---

## Información General

- **Base URL**: `http://localhost:3000` (desarrollo) o tu dominio de producción.
- **Autenticación**: Todos los endpoints requieren un token JWT de Supabase Auth en el header `Authorization`.
- **Content-Type**: `application/json` (excepto `/api/extract` que usa `multipart/form-data`).
- **Latencia típica** (`/api/chat`): 15–25 s (consulta corta); 60–120 s con PDF adjunto.
- **Timeout del proxy**: 180 s (3 min). Si se agota, n8n puede seguir procesando en segundo plano.

### Headers comunes

```http
Authorization: Bearer <supabase_access_token>
Content-Type: application/json
```

---

## Endpoints

### 1. `POST /api/chat` — Enviar consulta al agente

Proxy seguro al webhook de n8n. La URL del webhook y el secreto nunca llegan al navegador.

#### Request

```http
POST /api/chat
Authorization: Bearer <token>
Content-Type: application/json
```

**Body:**

| Campo | Tipo | Requerido | Descripción |
|---|---|---|---|
| `mensaje` | `string` | Sí* | Consulta del usuario (max 4,000 caracteres) |
| `conversacion_id` | `string (UUID)` | No | ID de conversación existente para continuar |
| `documento_texto` | `string` | No | Texto extraído (legacy, un archivo) |
| `documento_nombre` | `string` | No | Nombre del archivo (legacy) |
| `documentos` | `array` | No | Hasta 5 adjuntos: `{ "nombre", "texto" }` |

> *Al menos uno de `mensaje`, `documento_texto` o `documentos` debe contener texto.

El backend concatena adjuntos al mensaje para n8n. La **búsqueda RAG** usa la pregunta (sin el bloque de documento); el **especialista** recibe el texto completo.

**Ejemplo:**

```json
{
  "mensaje": "¿Qué impuestos debe pagar una empresa agroindustrial en Santa Cruz?",
  "conversacion_id": null
}
```

**Ejemplo con documento adjunto:**

```json
{
  "mensaje": "¿Está bien mi balance general?",
  "conversacion_id": "550e8400-e29b-41d4-a716-446655440000",
  "documento_texto": "ACTIVOS\nCaja: Bs 15,000\nBancos: Bs 120,000\n...",
  "documento_nombre": "balance_2025.pdf"
}
```

#### Response (200 OK)

```json
{
  "conversacion_id": "550e8400-e29b-41d4-a716-446655440000",
  "dominio": "tributario",
  "respuesta": "Según la **Ley 843**, una empresa agroindustrial en Santa Cruz...\n\n> *Información orientativa; no sustituye la asesoría de un profesional habilitado.*",
  "fuentes": [
    {
      "titulo": "IVA - Ley 843",
      "articulo": "chunk-3",
      "tipo": "ley",
      "fuente": "impuestos.gob.bo",
      "similitud": 0.847
    },
    {
      "titulo": "IUE - Ley 843",
      "articulo": "chunk-7",
      "tipo": "ley",
      "fuente": "impuestos.gob.bo",
      "similitud": 0.791
    }
  ],
  "titulo": "¿Qué impuestos debe pagar una empresa agro…"
}
```

#### Campos de la respuesta

| Campo | Tipo | Descripción |
|---|---|---|
| `conversacion_id` | `string` | UUID de la conversación (usar para continuar) |
| `dominio` | `string` | Dominio clasificado: `tributario`, `auditoria`, `general` |
| `respuesta` | `string` | Respuesta del agente en Markdown |
| `fuentes` | `array` | Fuentes legales citadas por el agente |
| `titulo` | `string \| undefined` | Título auto-generado (solo en conversación nueva) |

#### Errores

| Código | Causa | Ejemplo |
|---|---|---|
| 400 | Mensaje vacío o body inválido | `{"error": "El mensaje no puede estar vacío"}` |
| 401 | Token inválido o expirado | `{"error": "No autenticado"}` |
| 500 | Variables de entorno faltantes | `{"error": "Falta configurar N8N_WEBHOOK_URL..."}` |
| 502 | n8n caído, timeout (>180 s), respuesta vacía o JSON inválido | `{"error": "No se pudo conectar con el orquestador (n8n)", "detail": "..."}` |

---

### 2. `POST /api/extract` — Extraer texto de documentos

Procesa archivos en el servidor y devuelve el texto extraído. Soporta múltiples formatos.

#### Request

```http
POST /api/extract
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

**Body:** `FormData` con un campo `file`.

**Formatos soportados:**

| Formato | Extensiones | Método de extracción |
|---|---|---|
| PDF | `.pdf` | `pdf-parse` (extracción de texto) |
| Word | `.docx` | `mammoth` (texto raw) |
| Excel | `.xlsx`, `.xls`, `.csv` | `xlsx` (conversión a CSV) |
| Imágenes | `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.bmp` | Gemini Vision (OCR inteligente) |
| Texto | `.txt`, `.md` | Lectura directa (UTF-8) |

**Límites:**
- Tamaño máximo: **15 MB**
- Texto extraído máximo: **12,000 caracteres** (truncado con aviso)

#### Response (200 OK)

```json
{
  "nombre": "balance_2025.pdf",
  "tipo": "pdf",
  "texto": "ESTADO DE SITUACIÓN FINANCIERA\nAl 31 de diciembre de 2025\n\nACTIVOS\nActivo Corriente\n  Caja y Bancos: Bs 135,000.00\n  Cuentas por Cobrar: Bs 280,000.00\n..."
}
```

#### Errores

| Código | Causa |
|---|---|
| 400 | No se adjuntó archivo o no se pudo leer |
| 413 | Archivo supera 15 MB |
| 415 | Formato no soportado |
| 422 | No se pudo extraer texto (archivo vacío/ilegible) |
| 500 | Error interno de procesamiento |

---

### 3. `GET /api/history` — Listar conversaciones

Devuelve las últimas 50 conversaciones del usuario autenticado, con títulos enriquecidos.

#### Request

```http
GET /api/history
Authorization: Bearer <token>
```

#### Response (200 OK)

```json
{
  "conversaciones": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "titulo": "¿Qué impuestos debe pagar una empresa agro…",
      "created_at": "2026-05-30T15:30:00.000Z"
    },
    {
      "id": "660f9500-f30c-52e5-b827-557766551111",
      "titulo": "Consulta sobre facturación electrónica",
      "created_at": "2026-05-29T10:15:00.000Z"
    }
  ]
}
```

---

### 4. `GET /api/history?conv=<uuid>` — Obtener mensajes

Devuelve todos los mensajes de una conversación específica, verificando que pertenezca al usuario.

#### Request

```http
GET /api/history?conv=550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <token>
```

#### Response (200 OK)

```json
{
  "mensajes": [
    {
      "rol": "user",
      "contenido": "¿Qué impuestos debe pagar una empresa agroindustrial?",
      "fuentes": []
    },
    {
      "rol": "assistant",
      "contenido": "Según la Ley 843...",
      "fuentes": [
        {
          "titulo": "IVA - Ley 843",
          "articulo": "chunk-3",
          "tipo": "ley"
        }
      ]
    }
  ]
}
```

#### Errores

| Código | Causa |
|---|---|
| 401 | No autenticado |
| 404 | Conversación no encontrada o no pertenece al usuario |

---

### 5. `DELETE /api/history?conv=<uuid>` — Eliminar conversación

Elimina una conversación y todos sus mensajes (cascade). Operación idempotente.

#### Request

```http
DELETE /api/history?conv=550e8400-e29b-41d4-a716-446655440000
Authorization: Bearer <token>
```

#### Response (200 OK)

```json
{
  "ok": true
}
```

> Si la conversación ya fue eliminada, retorna `{"ok": true, "already_deleted": true}`.

---

### 6. `POST /api/session` — Iniciar sesión / Provisioning

Obtiene (o crea) el `cliente_id` del usuario autenticado. Se llama tras el login para asegurar que existe la organización y el cliente en Supabase.

#### Request

```http
POST /api/session
Authorization: Bearer <token>
```

#### Response (200 OK)

```json
{
  "cliente_id": "770a0600-g41d-63f6-c938-668877662222",
  "email": "usuario@correo.com"
}
```

---

## Webhook de n8n (Interno)

> Este endpoint es interno y no debe ser expuesto directamente al navegador.

### `POST /webhook/auditoria`

**Headers:**

```http
x-auditoria-secret: <N8N_SHARED_SECRET>
Content-Type: application/json
```

**Body:**

```json
{
  "cliente_id": "uuid",
  "mensaje": "consulta del usuario (max 4000 chars)",
  "conversacion_id": "uuid-opcional",
  "secret": "N8N_SHARED_SECRET"
}
```

**Response:**

```json
{
  "conversacion_id": "uuid",
  "dominio": "tributario|auditoria|general",
  "respuesta": "texto en markdown",
  "fuentes": [...],
  "titulo": "titulo-si-es-nueva"
}
```

---

## Función RPC de Supabase (Interna)

### `match_documentos`

Búsqueda semántica sobre la base de conocimiento vectorial.

```sql
SELECT * FROM match_documentos(
  query_embedding  := '[0.1, 0.2, ...]'::vector(768),
  match_count      := 5,
  filtro_tipo      := 'ley',      -- NULL para todos
  similitud_minima := 0.3
);
```

**Retorna:**

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `uuid` | ID del documento |
| `titulo` | `text` | Título del documento |
| `fuente` | `text` | URL/referencia de origen |
| `tipo` | `text` | Tipo: ley, rnd, decreto, norma_auditoria |
| `articulo` | `text` | Referencia del chunk |
| `contenido` | `text` | Texto del chunk |
| `similitud` | `float` | Score de similitud coseno (0-1) |

---

## Códigos de Error Comunes

| Código HTTP | Significado | Acción recomendada |
|---|---|---|
| 400 | Solicitud malformada | Verificar el body del request |
| 401 | No autenticado | Renovar el token de Supabase |
| 404 | Recurso no encontrado | Verificar el UUID |
| 413 | Archivo muy grande | Reducir el tamaño del archivo |
| 415 | Formato no soportado | Usar un formato compatible |
| 422 | No se pudo procesar | Verificar que el archivo tenga contenido |
| 500 | Error interno | Verificar variables de entorno |
| 502 | Error del orquestador | Verificar que n8n esté activo |
