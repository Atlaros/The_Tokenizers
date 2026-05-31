# Roadmap y Próximos Pasos — AuditorIA

> Plan técnico de evolución del proyecto, organizado por fases de prioridad.

---

## Resumen del Estado Actual

### ✅ Lo que ya está construido (MVP)

| Componente | Estado | Detalles |
|---|---|---|
| **Orquestador n8n** | ✅ Completo | RAG semántico, Cohere especialista + Groq clasificador/perfil, prompts en `n8n/prompts/` |
| **Base de datos** | ✅ Completo | 8 scripts SQL, RLS multi-tenant, pgvector, triggers |
| **Pipeline de ingesta** | ✅ Completo | Multi-formato (PDF, Word, HTML, imágenes OCR), scraper seguro |
| **Frontend Next.js** | ✅ Completo | Auth, historial, dark mode, upload de documentos, Markdown |
| **Frontend Streamlit** | ✅ Funcional | Prototipo de chat con memoria (legacy) |
| **Documentación** | ✅ Completo | README, arquitectura, análisis de negocio, API ref, deploy guide |

---

## 🔴 Fase 1 — Consolidación (1-2 semanas)

> Objetivo: Hacer el MVP más robusto, testeable y con mejor corpus.

### 1.1 Ampliar la base legal

| Tarea | Prioridad | Esfuerzo |
|---|---|---|
| Ingestar la totalidad de la **Ley 843** (Texto Ordenado vigente) | 🔴 Alta | 4h |
| Ingestar el **Código Tributario** (Ley 2492) completo | 🔴 Alta | 4h |
| Ingestar las **RND vigentes del SIN** (facturación, retenciones, etc.) | 🔴 Alta | 8h |
| Ingestar **NIA adoptadas** y pronunciamientos del CAUB | 🟡 Media | 4h |
| Crear un **registro de versiones** del corpus (qué se ingestó y cuándo) | 🟡 Media | 2h |

### 1.2 Validación con expertos

| Tarea | Prioridad | Esfuerzo |
|---|---|---|
| Preparar un set de **20 preguntas de referencia** con respuestas esperadas | 🔴 Alta | 4h |
| Evaluar las respuestas del agente vs. respuestas de un contador certificado | 🔴 Alta | 8h |
| Documentar los **falsos positivos y errores** detectados | 🔴 Alta | 4h |
| Ajustar el **prompt del especialista** según las discrepancias encontradas | 🟡 Media | 4h |

### 1.3 Tests automatizados

| Tarea | Prioridad | Esfuerzo |
|---|---|---|
| Tests unitarios para funciones SQL (`match_documentos`, `generar_titulo`) | 🔴 Alta | 4h |
| Tests de integración para las API Routes (chat, extract, history, session) | 🔴 Alta | 8h |
| Tests del pipeline de ingesta (chunking, embedding, insert) | 🟡 Media | 4h |
| Test de contrato del webhook de n8n (schema de request/response) | 🟡 Media | 2h |
| CI/CD: GitHub Action que ejecute tests en cada PR | 🟡 Media | 4h |

### 1.4 Logging y monitoreo

| Tarea | Prioridad | Esfuerzo |
|---|---|---|
| Logging estructurado en las API Routes (request, latencia, errores) | 🔴 Alta | 4h |
| Tabla de métricas en Supabase (consultas/día, latencia p95, errores) | 🟡 Media | 4h |
| Dashboard de métricas básico (opcional, puede ser una vista SQL) | 🟢 Baja | 4h |

---

## 🟡 Fase 2 — Mejoras Funcionales (2-4 semanas)

> Objetivo: Mejorar la calidad de las respuestas y la experiencia de usuario.

### 2.1 Mejoras al RAG

| Tarea | Prioridad | Esfuerzo | Impacto |
|---|---|---|---|
| **Citado por artículo exacto**: Mejorar el chunking para identificar artículos/secciones específicas en vez de `chunk-N` | 🔴 Alta | 12h | 🟢 Alto |
| **Re-ranking**: Cross-encoder (ej. `ms-marco-MiniLM-L-6-v2`) para reordenar los chunks por relevancia real | 🔴 Alta | 8h | 🟢 Alto |
| **Hybrid search**: Combinar búsqueda semántica (pgvector) con búsqueda BM25 (full-text) | 🟡 Media | 8h | 🟡 Medio |
| **Caché de embeddings**: Almacenar embeddings de consultas frecuentes para evitar recalcular | 🟡 Media | 4h | 🟡 Medio |
| **Índice HNSW**: Migrar de IVFFlat a HNSW cuando el corpus supere 10,000 chunks | 🟢 Baja | 4h | 🟡 Medio |

### 2.2 Mejoras al frontend

| Tarea | Prioridad | Esfuerzo | Impacto |
|---|---|---|---|
| **Streaming de respuestas**: SSE para mostrar la respuesta del LLM en tiempo real | 🔴 Alta | 12h | 🟢 Alto |
| **Exportar conversaciones**: Descargar historial en PDF o Word | 🟡 Media | 8h | 🟡 Medio |
| **Búsqueda en historial**: Filtrar conversaciones por texto | 🟡 Media | 4h | 🟡 Medio |
| **Feedback del usuario**: Botones 👍/👎 en cada respuesta | 🟡 Media | 4h | 🟢 Alto |
| **Responsive mobile**: Optimizar el layout para pantallas pequeñas | 🟡 Media | 4h | 🟡 Medio |
| **PWA**: Instalar como app en el teléfono (manifest.json + service worker) | 🟢 Baja | 4h | 🟡 Medio |

### 2.3 Mejoras al agente

| Tarea | Prioridad | Esfuerzo | Impacto |
|---|---|---|---|
| **Detección de cambios normativos**: Comparar corpus actual vs. nuevo scraping | 🟡 Media | 8h | 🟢 Alto |
| **Resumen de conversación**: Generar un resumen ejecutivo descargable | 🟡 Media | 4h | 🟡 Medio |
| **Calculadora tributaria**: Calcular IVA, IT, IUE basándose en datos del cliente | 🟡 Media | 12h | 🟢 Alto |
| **Alertas de vencimientos**: Notificaciones de fechas límite tributarias por régimen | 🟡 Media | 8h | 🟢 Alto |
| **Multi-documento**: Comparar/cruzar múltiples documentos adjuntos | 🟢 Baja | 8h | 🟡 Medio |

### 2.4 Panel de administración

| Tarea | Prioridad | Esfuerzo |
|---|---|---|
| Dashboard de métricas: consultas/día, usuarios activos, latencia | 🟡 Media | 12h |
| Gestión del corpus: ver/eliminar/re-ingestar documentos | 🟡 Media | 8h |
| Revisión de respuestas: moderación y feedback | 🟡 Media | 8h |
| Gestión de usuarios y organizaciones | 🟢 Baja | 8h |

---

## 🟢 Fase 3 — Escalamiento (1-3 meses)

> Objetivo: Preparar el sistema para uso comercial y escalar.

### 3.1 Integraciones externas

| Integración | Prioridad | Esfuerzo | Descripción |
|---|---|---|---|
| **Facturación electrónica (SIN)** | 🟡 Media | 40h | Verificar y analizar facturas del sistema del SIN |
| **Calendario tributario** | 🟡 Media | 12h | Sincronización con fechas límite del SIN |
| **API pública** | 🟡 Media | 16h | Endpoint para integraciones B2B (ERPs, software contable) |

### 3.2 Calidad y evaluación

| Tarea | Prioridad | Esfuerzo |
|---|---|---|
| Pipeline de evaluación automatizada (RAGAS, LLM-as-judge) | 🔴 Alta | 20h |
| Dataset de referencia: 100+ preguntas con respuestas gold-standard | 🔴 Alta | 16h |
| A/B testing de prompts y parámetros del RAG | 🟡 Media | 12h |
| Evaluación de alucinaciones y factualidad | 🟡 Media | 8h |

### 3.3 Infraestructura de producción

| Tarea | Prioridad | Esfuerzo |
|---|---|---|
| CI/CD completo: lint, test, build, deploy automático | 🔴 Alta | 12h |
| Entorno de staging (separado de producción) | 🔴 Alta | 8h |
| Monitoreo con Sentry (errores) + uptime monitoring | 🟡 Media | 4h |
| Backups automatizados de la base de datos | 🟡 Media | 4h |
| CDN y optimización de assets | 🟢 Baja | 4h |

### 3.4 Modelo de negocio

| Tarea | Prioridad | Esfuerzo |
|---|---|---|
| Implementar planes de suscripción con límites de consultas | 🟡 Media | 16h |
| Stripe/PayPal integration para pagos | 🟡 Media | 12h |
| Landing page de marketing | 🟡 Media | 8h |
| Onboarding guiado para nuevos usuarios | 🟢 Baja | 8h |

---

## 🔵 Fase 4 — Visión a Largo Plazo (3-6 meses)

> Objetivo: Diferenciación técnica y expansión de mercado.

### 4.1 Mejoras técnicas avanzadas

| Tarea | Descripción |
|---|---|
| **Fine-tuning** | Entrenamiento especializado de un modelo sobre corpus tributario boliviano |
| **Agente con herramientas** | Agente que puede ejecutar cálculos tributarios, generar formularios |
| **Grafos de conocimiento** | Complementar pgvector con un knowledge graph de la normativa |
| **Multimodal nativo** | Procesamiento directo de imágenes/PDF sin extracción previa |

### 4.2 Productos adicionales

| Producto | Descripción |
|---|---|
| **App móvil nativa** | Android/iOS para consultas rápidas |
| **Plugin para ERPs** | Integración directa con MONICA, SAP Business One, etc. |
| **Curso IA + Tributación** | Formación online para contadores |

---

## Métricas de Éxito por Fase

| Fase | KPI Principal | Objetivo |
|---|---|---|
| **Fase 1** | Corpus ingestado + tests passing | 100% de Ley 843 + 20 tests |
| **Fase 2** | Satisfacción del usuario | NPS ≥ 40, latencia p95 < 5s |
| **Fase 3** | Usuarios activos mensuales | 100+ MAU, 0 incidentes críticos |
| **Fase 4** | Revenue | 50+ suscriptores pagados |

---

## Prioridades Inmediatas (Post-Hackathon)

> Las **5 tareas más importantes** para ejecutar inmediatamente:

1. 🔴 **Ampliar la base legal** — Ingestar Ley 843 completa y Código Tributario.
2. 🔴 **Validación con un contador** — Evaluar 20 preguntas de referencia.
3. 🔴 **Citado por artículo** — Mejorar la identificación de artículos en los chunks.
4. 🔴 **Streaming de respuestas** — Implementar SSE para UX de tiempo real.
5. 🔴 **Tests básicos** — Cobertura mínima para API Routes y funciones SQL.
