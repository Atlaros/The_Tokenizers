<![CDATA[# Análisis de Negocio — AuditorIA

> Hackathon Build With AI 2026 · GDG Santa Cruz · Equipo The_Tokenizers

---

## 1. FODA (Fortalezas, Oportunidades, Debilidades, Amenazas)

### ✅ Fortalezas

| Fortaleza | Detalle |
|---|---|
| **Trazabilidad legal** | Cada respuesta cita la normativa vigente con referencias específicas, eliminando la ambigüedad |
| **Stack open-source y cloud** | Groq/Llama, Supabase, n8n: bajo costo operativo y escalable sin vendor lock-in |
| **Multi-tenant nativo** | RLS de PostgreSQL aísla datos por organización desde el día 1, listo para múltiples empresas |
| **Memoria persistente** | Historial de conversación + perfil del cliente → asesoría contextualizada y personalizada |
| **Anti-alucinación** | El agente solo responde con base en el contexto recuperado (RAG) y nunca inventa artículos |
| **Análisis documental** | Procesamiento de PDFs, balances, facturas e imágenes directamente en el chat |
| **Metodología consultiva** | Flujo de 3 fases (levantamiento → diagnóstico → asesoría) como un auditor senior real |

### 🌟 Oportunidades

| Oportunidad | Detalle |
|---|---|
| **Alta informalidad tributaria** | El 80% de las PYMEs en Bolivia enfrenta dificultades de cumplimiento tributario |
| **Sector agropecuario de Santa Cruz** | Motor económico del país con necesidades específicas (RAU, facturación) |
| **Escasez de asesoría accesible** | Contadores especializados son costosos y no siempre disponibles |
| **Facturación electrónica** | Obligatoriedad creciente genera demanda de orientación digital |
| **Integración con sistemas del SIN** | Oportunidad de verificar datos en tiempo real |
| **Expansión regional** | Legislaciones tributarias similares en Latinoamérica |

### ⚠️ Debilidades

| Debilidad | Mitigación |
|---|---|
| Calidad limitada por cobertura documental | Ampliación continua del corpus + validación experta |
| Dependencia de APIs externas (Groq, Google) | Modelos open-source alternativos, fallback planificado |
| Free-tier con límites | Modelo de monetización para subsidiar infraestructura |
| Requiere validación legal para producción | Colaboración con colegios profesionales |
| Sin versión mobile nativa | PWA como paso intermedio, app nativa en roadmap |

### 🔴 Amenazas

| Amenaza | Mitigación |
|---|---|
| Cambios normativos frecuentes | Pipeline de actualización automatizada (scraping + re-ingesta) |
| Responsabilidad legal por consejos erróneos | Disclaimer obligatorio + citas + trazabilidad |
| Competencia de software contable establecido | Diferenciación por IA conversacional + RAG trazable |
| Regulación de IA en el sector financiero | Transparencia del sistema + auditoría de respuestas |

---

## 2. PESTEL

### Análisis del entorno externo

| Factor | Análisis | Impacto |
|---|---|---|
| **Político** | Política tributaria activa del Estado y del SIN; incentivos a la formalización y digitalización. Programa de modernización del SIN. | 🟢 Favorable |
| **Económico** | Santa Cruz como polo agroindustrial y comercial. Costos de cumplimiento elevados para PYMEs (~15% de ingresos en gestión tributaria). Crecimiento de la economía digital. | 🟢 Favorable |
| **Social** | Baja cultura tributaria (índice de informalidad ~60%). Brecha digital en zonas rurales. Creciente confianza en herramientas digitales entre jóvenes profesionales. | 🟡 Mixto |
| **Tecnológico** | Adopción creciente de IA generativa. Facturación electrónica obligatoria. Conectividad en aumento (4G/5G). Infraestructura cloud disponible en la región. | 🟢 Favorable |
| **Ecológico** | Digitalización reduce uso de papel en procesos contables y auditoría. Alineación con iniciativas de gobierno digital y sostenibilidad. | 🟢 Favorable |
| **Legal** | Ley 843 (impuestos), Código Tributario (Ley 2492), RND del SIN, normas de auditoría (NIA/CAUB). Ley de protección de datos personales. Regulaciones incipientes sobre IA. | 🟡 Mixto |

---

## 3. Lean Canvas

| Bloque | Contenido |
|---|---|
| **Problema** | (1) Normativa tributaria compleja y cambiante; (2) Errores de cumplimiento que generan multas; (3) Asesoría especializada cara, lenta y no siempre disponible. |
| **Segmento de clientes** | **Primario:** PYMEs y productores agroindustriales de Santa Cruz. **Secundario:** Contadores independientes, despachos contables, estudiantes de contaduría. |
| **Propuesta de valor única** | Asesoría tributaria boliviana **instantánea**, con **fuentes legales citadas**, **memoria del cliente** y **análisis de documentos**, accesible 24/7 desde cualquier dispositivo. |
| **Solución** | Sistema multi-agente RAG (n8n + Supabase pgvector + Groq) que clasifica consultas, busca normativa relevante y genera respuestas fundamentadas con metodología de auditoría. |
| **Canales** | Web (Next.js), futura integración WhatsApp Business, portal para despachos contables, API para integraciones. |
| **Flujos de ingreso** | (1) Suscripción por organización/profesional (planes por nº de consultas); (2) Plan premium con análisis documental ilimitado; (3) API para integraciones B2B. |
| **Estructura de costos** | APIs LLM/embeddings (pay-per-use), hosting Supabase + n8n, desarrollo y mantenimiento, validación legal del corpus. |
| **Métricas clave** | Consultas resueltas/día, % con fuente citada, satisfacción del usuario, clientes recurrentes (retención), tiempo de respuesta p95, precisión de respuestas (evaluación). |
| **Ventaja injusta** | Base legal boliviana curada + trazabilidad de fuentes + contexto histórico por cliente + metodología consultiva de auditoría + memoria persistente de perfil. |

---

## 4. Impacto Esperado

### Impacto cuantificable

| Métrica | Situación actual | Con AuditorIA |
|---|---|---|
| Tiempo de consulta normativa | 1-4 horas (búsqueda manual) | **< 30 segundos** |
| Costo de consulta básica | Bs 150-500 (contador) | **Incluido en suscripción** |
| Errores en declaraciones | ~25% de PYMEs sancionadas/año | **Reducción estimada 40-60%** |
| Acceso a asesoría 24/7 | No disponible | **Disponible inmediatamente** |
| Trazabilidad de consejos | Verbal, sin registro | **100% trazable con fuentes** |

### Impacto social

- **Reducir la informalidad tributaria** en el sector agropecuario de Santa Cruz.
- **Democratizar el acceso** a asesoría tributaria de calidad.
- **Prevenir sanciones** por errores de cumplimiento en PYMEs.
- **Empoderar a contadores** con una herramienta de consulta rápida y fundamentada.
- **Contribuir a la formalización** de la economía boliviana.

---

## 5. Modelo de Monetización Propuesto

### Planes de servicio

| Plan | Precio estimado | Características |
|---|---|---|
| **Básico** | Gratuito | 10 consultas/mes, sin adjuntos, 1 usuario |
| **Profesional** | Bs 99/mes | 200 consultas/mes, adjuntos ilimitados, historial completo |
| **Empresa** | Bs 299/mes | Consultas ilimitadas, múltiples usuarios, API, soporte prioritario |
| **Despacho** | Bs 599/mes | Todo lo anterior + multi-organización, panel de administración |

### Fuentes de ingreso adicionales

- **API para integraciones**: Software contable, ERPs, sistemas de facturación.
- **Formación y certificación**: Cursos de uso de IA en tributación.
- **Consultoría de implementación**: Para despachos y empresas grandes.

---

## 6. Análisis Competitivo

| Competidor | Tipo | Diferenciación de AuditorIA |
|---|---|---|
| Contadores/auditores independientes | Servicio humano | Disponibilidad 24/7, costo menor, trazabilidad |
| Software contable (MONICA, SAP) | Software | Conversacional, especializado en normativa BO |
| ChatGPT/Claude genérico | IA general | Especializado en Bolivia, con RAG trazable |
| Buscadores legales (LexiVox) | Búsqueda textual | Respuestas interpretativas, no solo links |

---

## 7. Próximos Pasos Comerciales

1. **Validación de mercado**: Entrevistas con 20 PYMEs y 10 contadores de Santa Cruz.
2. **Programa piloto**: 50 usuarios beta gratuitos durante 3 meses.
3. **Alianzas estratégicas**: Colegio de Auditores de Bolivia (CAUB), SIN, cámaras de comercio.
4. **Lanzamiento MVP comercial**: Con plan freemium + profesional.
5. **Medición de impacto**: KPIs de reducción de errores tributarios y satisfacción.
]]>
