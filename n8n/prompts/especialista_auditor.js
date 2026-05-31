/**
 * Referencia de metodología del Agente Especialista.
 * Fuente de verdad operativa: prompts/construir_prompt_especialista.template.js
 * (se inyecta en n8n → nodo "Construir prompt especialista").
 *
 * Pilares del prompt reforzado:
 * - Anti-respuestas genéricas (cifra + partida obligatorias)
 * - Detección EERR vs Balance (no mezclar estados)
 * - Checklist "Documentación pendiente" priorizado
 * - Asientos / reclasificación y efecto tributario
 * - Formato estructurado con implicaciones al objetivo del cliente
 */

module.exports = {
  version: "2026-05-31",
  nodos: ["Construir prompt especialista"],
  secciones: [
    "antiGenerico",
    "documentosEEFF",
    "checklistDocs",
    "asientos",
    "metodologia",
    "formatoEEFF",
  ],
};
