# Análisis de negocio — AuditorIA

> Entregable obligatorio del hackathon (FODA, PESTEL y Lean Canvas · 10 pts).

---

## 1. FODA

### Fortalezas
- Respuestas **trazables** con cita de la normativa vigente (anti-alucinación).
- Stack 100% **cloud + open source** (Groq/Llama, Supabase, n8n): bajo costo y escalable.
- **Multi-tenant con RLS**: listo para múltiples organizaciones/clientes desde el día 1.
- Historial contable y de conversación → asistencia **contextualizada**.

### Oportunidades
- Alta **informalidad tributaria** en PYMEs y sector agropecuario de Santa Cruz.
- Escasez de asesoría tributaria accesible y actualizada.
- Integración futura con el SIN, facturación electrónica y régimen RAU.

### Debilidades
- Calidad limitada por la **cobertura de la base documental** cargada.
- Dependencia de APIs externas (Groq, Google) y de su free-tier.
- Requiere **validación legal experta** del contenido para uso en producción.

### Amenazas
- Cambios normativos frecuentes → necesidad de actualizar la base legal.
- Responsabilidad legal por consejos erróneos (mitigado con disclaimer + cita de fuentes).
- Competencia de despachos contables y software contable establecido.

---

## 2. PESTEL

| Factor | Análisis |
|---|---|
| **Político** | Política tributaria del Estado y del SIN; incentivos a la formalización. |
| **Económico** | Costos de cumplimiento elevados para PYMEs; Santa Cruz como polo económico/agroindustrial. |
| **Social** | Baja cultura tributaria y brecha de acceso a asesoría especializada. |
| **Tecnológico** | Adopción creciente de IA; facturación electrónica obligatoria; conectividad en aumento. |
| **Ecológico** | Indirecto: digitalización reduce uso de papel en procesos contables. |
| **Legal** | Ley 843, Código Tributario (Ley 2492), RND del SIN, normas de auditoría; protección de datos. |

---

## 3. Lean Canvas

| Bloque | Contenido |
|---|---|
| **Problema** | Normativa tributaria compleja y cambiante; errores de cumplimiento; asesoría cara/lenta. |
| **Segmento de clientes** | PYMEs y productores agroindustriales de Santa Cruz; contadores; estudiantes de contaduría. |
| **Propuesta de valor única** | Asesoría tributaria boliviana instantánea, **con fuentes citadas** y memoria del cliente. |
| **Solución** | Agente RAG (n8n + Supabase pgvector + Groq) sobre la normativa boliviana. |
| **Canales** | Web (Streamlit), futura integración WhatsApp/web de despachos. |
| **Flujos de ingreso** | Suscripción por organización/profesional; planes por nº de consultas. |
| **Estructura de costos** | APIs LLM/embeddings (free-tier→pago por uso), hosting Supabase/n8n. |
| **Métricas clave** | Consultas resueltas, % con fuente citada, clientes recurrentes, tiempo de respuesta. |
| **Ventaja injusta** | Base legal boliviana curada + trazabilidad + contexto histórico por cliente. |

---

## 4. Impacto esperado

- Reducir el tiempo de consulta normativa de horas a segundos.
- Disminuir errores de declaración y sanciones en PYMEs.
- Acercar la formalización tributaria al sector agropecuario de Santa Cruz.

## 5. Próximos pasos

- Ampliar y validar la base legal con expertos.
- Frontend completo + autenticación de usuarios (Supabase Auth).
- Integración con facturación electrónica y alertas de vencimientos.
- Panel de auditoría de respuestas y feedback.
