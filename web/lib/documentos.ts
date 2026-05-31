export type DocumentoAdjunto = { nombre: string; texto: string };

export const MAX_ADJUNTOS_POR_MENSAJE = 5;
export const MAX_CHARS_DOCUMENTOS_TOTAL = 28000;

/** Formatea varios documentos para el mensaje que recibe n8n / el LLM. */
export function adjuntarDocumentosAlMensaje(
  mensajeBase: string,
  documentos: DocumentoAdjunto[]
): string {
  if (!documentos.length) return mensajeBase;

  const bloques = documentos.map(
    (d, i) =>
      `[DOCUMENTO ADJUNTO ${i + 1}/${documentos.length}: ${d.nombre}]\n"""\n${d.texto}\n"""`
  );

  let cuerpo = bloques.join("\n\n");
  if (cuerpo.length > MAX_CHARS_DOCUMENTOS_TOTAL) {
    cuerpo =
      cuerpo.slice(0, MAX_CHARS_DOCUMENTOS_TOTAL) +
      "\n…[contenido de documentos truncado por longitud total]";
  }

  const prefijo = mensajeBase.trim() ? `${mensajeBase.trim()}\n\n` : "";
  return (
    `${prefijo}${cuerpo}\n` +
    `(Analiza todos los documentos adjuntos como parte de la consulta. Identifica el tipo de cada uno — EERR, balance, etc. — y no mezcles cifras entre documentos distintos.)`
  );
}

/**
 * Limpia el contenido de un mensaje de usuario para mostrarlo en la UI.
 * Reemplaza los bloques [DOCUMENTO ADJUNTO ...] """...""" con una etiqueta
 * limpia tipo 📎 archivo.pdf, para que al reabrir conversaciones desde
 * Supabase no se muestre el texto crudo del PDF/Word/Excel.
 */
export function limpiarContenidoParaUI(contenido: string): string {
  if (!contenido) return contenido;

  // Extraer nombres de archivos adjuntos
  const nombresRegex = /\[DOCUMENTO ADJUNTO\s+\d+\/\d+:\s*([^\]]+)\]/gi;
  const nombres: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = nombresRegex.exec(contenido)) !== null) {
    nombres.push(match[1].trim());
  }

  if (!nombres.length) return contenido;

  // Quitar bloques de documentos adjuntos completos
  let limpio = contenido
    // Quitar [DOCUMENTO ADJUNTO ...]\n"""..."""
    .replace(/\[DOCUMENTO ADJUNTO[^\]]*\]\s*"""[\s\S]*?"""/gi, "")
    // Quitar la instrucción final entre paréntesis
    .replace(/\(Analiza todos los documentos adjuntos[\s\S]*?distintos\.\)/gi, "")
    // Quitar truncado
    .replace(/…\[contenido de documentos truncado por longitud total\]/gi, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Agregar etiqueta limpia
  const etiqueta = `📎 *${nombres.join(", ")}*`;
  return limpio ? `${limpio}\n\n${etiqueta}` : etiqueta;
}

export function etiquetaAdjuntosUsuario(
  pregunta: string,
  documentos: DocumentoAdjunto[]
): string {
  const nombres = documentos.map((d) => d.nombre).join(", ");
  const base = pregunta.trim() || "Analiza los documentos adjuntos, por favor";
  return documentos.length
    ? `${base}\n\n📎 *${nombres}*`
    : base;
}
