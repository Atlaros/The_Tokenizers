# Guía de Despliegue — AuditorIA

> Guía paso a paso para desplegar AuditorIA en un entorno de desarrollo local o producción.

---

## Tabla de Contenidos

- [Requisitos Previos](#requisitos-previos)
- [Paso 1: Configurar Supabase](#paso-1-configurar-supabase)
- [Paso 2: Obtener API Keys](#paso-2-obtener-api-keys)
- [Paso 3: Configurar la Base de Datos](#paso-3-configurar-la-base-de-datos)
- [Paso 4: Ingestar la Base Legal](#paso-4-ingestar-la-base-legal)
- [Paso 5: Levantar n8n](#paso-5-levantar-n8n)
- [Paso 6: Importar el Workflow](#paso-6-importar-el-workflow)
- [Paso 7: Levantar el Frontend Web](#paso-7-levantar-el-frontend-web)
- [Paso 8: Verificar el Sistema](#paso-8-verificar-el-sistema)
- [Despliegue en Producción](#despliegue-en-producción)
- [Solución de Problemas](#solución-de-problemas)

---

## Requisitos Previos

### Software

| Requisito | Versión | Verificar con | Instalación |
|---|---|---|---|
| **Node.js** | ≥ 20, < 23 | `node --version` | [nodejs.org](https://nodejs.org) |
| **npm** | ≥ 10 | `npm --version` | Incluido con Node.js |
| **Python** | ≥ 3.10 | `python3 --version` | [python.org](https://python.org) |
| **pip** | ≥ 22 | `pip3 --version` | Incluido con Python |
| **Git** | ≥ 2.30 | `git --version` | [git-scm.com](https://git-scm.com) |

### Opcional (para funcionalidades avanzadas)

| Requisito | Para qué | Instalación |
|---|---|---|
| **Docker** | Levantar n8n en contenedor | [docker.com](https://docker.com) |
| **Tesseract OCR** | OCR de imágenes en la ingesta | `sudo apt install tesseract-ocr tesseract-ocr-spa` |

### Cuentas necesarias

| Servicio | Gratuito | URL |
|---|---|---|
| **Supabase** | Sí (free tier) | [supabase.com](https://supabase.com) |
| **Google Cloud / AI Studio** | Sí (API Key gratuita) | [aistudio.google.com](https://aistudio.google.com) |
| **Groq** | Sí (free tier generoso) | [console.groq.com](https://console.groq.com) |
| **Cohere** | Sí (trial / free tier) | [dashboard.cohere.com](https://dashboard.cohere.com) |

---

## Paso 1: Configurar Supabase

1. **Crear cuenta y proyecto** en [supabase.com](https://supabase.com):
   - Elige la región más cercana (ej. South America).
   - Guarda la contraseña de la base de datos.

2. **Obtener las claves** desde `Settings → API`:
   - `SUPABASE_URL`: URL del proyecto (ej. `https://xxx.supabase.co`)
   - `SUPABASE_ANON_KEY`: Clave pública (para el frontend, respeta RLS)
   - `SUPABASE_SERVICE_ROLE_KEY`: Clave privada (**nunca exponer al cliente**)

3. **Habilitar Auth** (para el frontend web):
   - En `Authentication → Providers`, habilita **Email** (ya habilitado por defecto).
   - Para **Google OAuth**: habilita el provider Google y configura las credenciales de OAuth 2.0.

> ⚠️ **Importante**: Deshabilita la confirmación de email en desarrollo:
> `Authentication → Settings → Email Auth → Confirm email → OFF`

---

## Paso 2: Obtener API Keys

### Google API Key (Embeddings + Vision)

1. Ve a [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Crea una API Key.
3. Copia la clave → `GOOGLE_API_KEY`.

### Groq API Key (clasificador, perfil, fallback)

1. Ve a [Groq Console](https://console.groq.com/keys).
2. Crea una API Key → `GROQ_API_KEY`.

### Cohere API Key (especialista)

1. Ve a [Cohere Dashboard](https://dashboard.cohere.com).
2. Crea una API Key → `COHERE_API_KEY`.

En `.env` define también `LLM_SPECIALIST_PROVIDER=cohere` y `LLM_CLASSIFIER_PROVIDER=groq`.

---

## Paso 3: Configurar la Base de Datos

1. En Supabase, ve a **SQL Editor**.
2. Ejecuta los scripts **en orden** (copia y pega cada archivo):

```bash
# Orden de ejecución:
db/01_schema.sql          # Tablas, extensiones, índices
db/02_rls.sql             # Políticas RLS
db/03_functions.sql       # Función match_documentos
db/04_seed.sql            # Datos demo (opcional)
db/05_perfil.sql          # Columna perfil en clientes
db/07_auth_clientes.sql   # Soporte multiusuario
db/08_titulos_conversacion.sql  # Títulos automáticos
```

3. **Verificar** que las tablas se crearon:
   - Ve a `Table Editor` y confirma: `organizaciones`, `clientes`, `conversaciones`, `mensajes`, `estados_contables`, `documentos`.

4. **Verificar pgvector**:
   - En SQL Editor ejecuta: `SELECT vector_dims('[1,2,3]'::vector);`
   - Debe retornar `3`.

---

## Paso 4: Ingestar la Base Legal

> **Importante:** La ingesta manual es la **única** forma de cargar vectores de normativa en `documentos`.  
> El chat hace embedding solo de la **pregunta** del usuario para buscar en esa base (`match_documentos`).

### 4.1 Configurar variables de entorno

```bash
cd AuditorIA
cp .env.example .env
```

Edita `.env` con tus valores:

```env
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
GOOGLE_API_KEY=tu_google_api_key
EMBEDDING_MODEL=gemini-embedding-001
EMBEDDING_DIM=768
```

### 4.2 Preparar el entorno Python

```bash
cd ingest
python3 -m venv .venv
source .venv/bin/activate    # Linux/Mac
# .venv\Scripts\activate     # Windows
pip install -r requirements.txt
```

### 4.3 Preparar los documentos

Coloca los archivos de la normativa boliviana en `ingest/data/raw/`:

```bash
mkdir -p data/raw
# Copia aquí tus archivos: ley_843.pdf, auditoria_normas.txt, etc.
```

### 4.4 Ejecutar la ingesta

```bash
# Opción A: Corpus de ejemplo completo
bash ingest_all.sh

# Opción B: Documento individual
python ingest.py --tipo ley --titulo "Ley 843 - IVA" \
  --fuente "impuestos.gob.bo" data/raw/iva.txt

# Opción C: Scraping de página oficial
python scrape.py --tipo rnd --titulo "RND facturación" \
  https://www.impuestos.gob.bo/RUTA
```

### 4.5 Verificar la ingesta

En el SQL Editor de Supabase:

```sql
-- Contar chunks ingestados
SELECT tipo, COUNT(*) as chunks FROM documentos GROUP BY tipo;

-- Verificar que los embeddings tienen la dimensión correcta
SELECT id, vector_dims(embedding) FROM documentos LIMIT 5;
```

---

## Paso 5: Levantar n8n

### Opción recomendada: Docker Compose (repo)

El proyecto incluye `docker-compose.yml` con **n8n 1.97.1** (`auditoria-n8n`), timeouts largos y telemetría reducida.

```bash
cd AuditorIA
cp .env.example .env   # completar todas las keys
docker compose up -d
curl -s http://localhost:5678/healthz   # debe responder 200
```

Tras editar `.env`:

```bash
docker compose up -d --force-recreate n8n
```

Accede a `http://localhost:5678` (primera vez: crear usuario admin).

> No uses `docker run -it --rm` para el día a día: al cerrar la terminal se cae n8n.

---

## Paso 6: Importar el Workflow

**Por CLI (recomendado):**

```bash
docker cp n8n/auditoria_workflow.json auditoria-n8n:/tmp/wf.json
docker exec auditoria-n8n n8n import:workflow --input=/tmp/wf.json
docker exec auditoria-n8n n8n update:workflow --id=51vlIWYaWRvEl30F --active=true
docker restart auditoria-n8n
```

**Por UI:** Workflows → Import → `n8n/auditoria_workflow.json` → activar.

1. Variables: las del `.env` raíz se inyectan vía `env_file` en Docker (`N8N_BLOCK_ENV_ACCESS_IN_NODE=false`).
2. URL webhook: `http://localhost:5678/webhook/51vlIWYaWRvEl30F/webhook/auditoria`
3. Mismo `N8N_SHARED_SECRET` en `.env` y `web/.env.local`.
4. En el editor: **Ctrl+Shift+R** si ves nodos obsoletos (`Embedding consulta`, `Formatear salida`).

---

## Paso 7: Levantar el Frontend Web

```bash
cd web
cp .env.local.example .env.local
```

Edita `web/.env.local`:

```env
# Server-side (NO expuestas al navegador)
N8N_WEBHOOK_URL=http://localhost:5678/webhook/51vlIWYaWRvEl30F/webhook/auditoria
N8N_SHARED_SECRET=tu-secreto-aleatorio
CLIENTE_ID_DEMO=00000000-0000-0000-0000-0000000000aa
SUPABASE_URL=https://TU-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key

# Públicas (sí expuestas al navegador, solo para Auth)
NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
```

```bash
npm install
npm run dev
```

Accede a `http://localhost:3000`.

---

## Paso 8: Verificar el Sistema

### Checklist de verificación

- [ ] **Supabase**: Tablas creadas, documentos ingestados, pgvector funcional.
- [ ] **n8n**: Workflow importado y activo, webhook accesible.
- [ ] **Frontend**: Login funcional, auto-provisioning de cliente.
- [ ] **Chat**: Enviar una consulta y recibir respuesta con fuentes.
- [ ] **Historial**: Las conversaciones aparecen en el sidebar.
- [ ] **Documentos**: Subir un PDF y recibir análisis.
- [ ] **Dark/Light mode**: Toggle funcional.

### Test rápido con curl

```bash
# 1. Verificar que n8n responde al webhook
curl -X POST http://localhost:5678/webhook/51vlIWYaWRvEl30F/webhook/auditoria \
  -H "Content-Type: application/json" \
  -H "x-auditoria-secret: tu-secreto" \
  -d '{
    "cliente_id": "00000000-0000-0000-0000-0000000000aa",
    "mensaje": "¿Qué es el IVA en Bolivia?",
    "secret": "tu-secreto"
  }'
```

---

## Despliegue en Producción

### Opciones recomendadas

| Componente | Servicio recomendado | Alternativa |
|---|---|---|
| **Frontend (Next.js)** | Vercel | Railway, Render, AWS Amplify |
| **n8n** | n8n Cloud | Railway, Render, VPS con Docker |
| **Base de datos** | Supabase (plan Pro) | Supabase (free tier para demo) |
| **Dominio** | Cualquier registrar | Cloudflare (DNS + CDN gratuito) |

### Consideraciones de producción

1. **HTTPS obligatorio** para todas las conexiones.
2. **Variables de entorno** configuradas en el servicio de hosting (no en archivos).
3. **Webhook URL** apuntando al dominio de producción de n8n.
4. **Redirect URLs** de OAuth configuradas en Supabase Auth.
5. **Límites de rate** en las API Routes para evitar abuso.
6. **Backups** periódicos de la base de datos.
7. **Monitoreo** de errores y latencias (Sentry, Datadog, etc.).

---

## Solución de Problemas

### "Connection lost" / Conexión perdida en n8n

Suele pasar cuando:

1. **n8n se apagó** — muy común si lo levantaste con `docker run -it --rm`: al cerrar la terminal o la pestaña, el contenedor muere.
2. **El workflow tarda mucho** (embedding + Groq + varios nodos) y la **interfaz web** pierde el WebSocket; la ejecución puede seguir en segundo plano.
3. **Falta de memoria** — Docker mata el contenedor (revisar `docker logs auditoria-n8n`).

**Solución recomendada — n8n en segundo plano:**

```bash
cd /ruta/a/AuditorIA
docker compose up -d
docker compose logs -f n8n   # ver si hay errores
curl -s http://localhost:5678/healthz
```

No uses `docker run -it --rm` para el día a día. Usa `docker compose` (archivo `docker-compose.yml` en el repo).

Si la UI dice "Connection lost" **mientras ejecutas manualmente**:

- Abre **Executions** (ejecuciones) y mira si terminó en verde o rojo.
- Prueba el chat desde la web; no hace falta tener el workflow abierto en el editor.
- Evita adjuntar muchos PDFs enormes a la vez (dispara timeouts y rate limits).

**Reinicio limpio:**

```bash
docker compose down
docker compose up -d
```

Luego en n8n: **activar** el workflow AuditorIA otra vez (`update:workflow --active=true` y reiniciar el contenedor).

### La web dice «No se pudo conectar» pero n8n corre

A menudo es **timeout del proxy** (antes 60 s, ahora 180 s en `/api/chat`), no caída de n8n:

- Consultas con **PDF** pueden tardar 1–2 min (extract + RAG + Cohere + perfil).
- Revisa en n8n **Executions**: la ejecución puede estar en verde aunque la web haya cortado antes.
- Prueba el webhook directo con `curl` (ver abajo).

### «Gemini rompió n8n» / login o webhook fallan

**Gemini no toca la UI de n8n.** Solo el nodo **RAG semántico normativa** llama a Google en cada chat (embedding de la consulta). Lo que suele romper el acceso es:

1. **Dos contenedores n8n** a la vez (por ejemplo `n8n_auditoria` y `auditoria-n8n`). Debe quedar solo uno con el puerto `5678`.
2. **n8n 2.x + import por CLI** sin completar el setup de usuario: el webhook queda sin registrar (404 en `/webhook/auditoria`).
3. **URL de webhook antigua**: en n8n 1.97 la URL de producción es  
   `http://localhost:5678/webhook/51vlIWYaWRvEl30F/webhook/auditoria`  
   (cópiala del nodo Webhook → Production URL).

Solución recomendada (repo):

```bash
docker compose down
docker stop n8n_auditoria 2>/dev/null; docker rm n8n_auditoria 2>/dev/null
docker compose up -d
docker cp n8n/auditoria_workflow.json auditoria-n8n:/tmp/wf.json
docker exec auditoria-n8n n8n import:workflow --input=/tmp/wf.json
docker exec auditoria-n8n n8n update:workflow --id=51vlIWYaWRvEl30F --active=true
docker restart auditoria-n8n
```

### El webhook de n8n no responde

```
Error: No se pudo conectar con el orquestador (n8n)
```

- Verificar que n8n está corriendo: `curl http://localhost:5678/healthz`
- Verificar que el workflow está **activo** (toggle verde en n8n).
- Verificar `N8N_WEBHOOK_URL` en `.env.local` → URL de **producción** del nodo Webhook (no `/webhook-test/`).
- Probar: `curl -X POST "$N8N_WEBHOOK_URL" -H "x-auditoria-secret: $N8N_SHARED_SECRET" -H "Content-Type: application/json" -d '{"cliente_id":"00000000-0000-0000-0000-0000000000aa","mensaje":"ping"}'`
- Si usas Docker, verificar el mapeo de puertos (`docker compose ps`).

### Error de secreto inválido

```
Error: No autorizado: secreto inválido
```

- `N8N_SHARED_SECRET` **no es** de Groq/Cohere/Google: lo defines tú.
- Debe ser **idéntico** en `.env` (raíz), `web/.env.local` y en el body/header del `curl`.
- Tras cambiar `.env`: `docker compose up -d --force-recreate n8n`.

### Los embeddings fallan

```
Error: Embedding falló (429): rate limit
```

- Google API tiene límites de requests por minuto.
- El script tiene retry exponencial automático (hasta 4 reintentos).
- Si persiste, esperar 60 segundos y reintentar.

### pgvector no encuentra resultados

- Verificar que hay documentos ingestados: `SELECT COUNT(*) FROM documentos WHERE embedding IS NOT NULL;`
- Verificar la dimensión: `SELECT vector_dims(embedding) FROM documentos LIMIT 1;` (debe ser 768).
- Reducir el `similitud_minima` a 0.0 para debug.

### Error de Auth en el frontend

```
Error: No autenticado
```

- Verificar `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Verificar que el email provider está habilitado en Supabase Auth.
- En desarrollo, deshabilitar la confirmación de email.

### Error de CORS

- Las API Routes de Next.js actúan como proxy, evitando problemas de CORS.
- **Nunca** llames directamente al webhook de n8n desde el navegador.

### Documentos no se procesan

- Verificar que `GOOGLE_API_KEY` está configurada (necesaria para imágenes vía Gemini Vision).
- PDF: verificar que contiene texto real (no solo imágenes escaneadas sin OCR).
- Tamaño máximo: 15 MB.
