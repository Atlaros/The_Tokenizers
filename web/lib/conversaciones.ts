export function generarTituloConversacion(contenido: string): string {
  let t = (contenido || "").trim();
  t = t.replace(/\[DOCUMENTO ADJUNTO[^\]]*\][\s\S]*/i, "").trim();
  t = t.replace(/\(Analiza este documento[\s\S]*/i, "").trim();
  t = t.replace(/"""[\s\S]*?"""/g, "").trim();
  t = t.replace(/\s+/g, " ").trim();
  if (t.length < 4) t = "Consulta tributaria";
  if (t.length > 55) t = `${t.slice(0, 52).trim()}…`;
  return t;
}

export type ConversacionRow = {
  id: string;
  titulo: string;
  created_at: string;
};

export async function enrichTitulosConversaciones(
  conversaciones: ConversacionRow[],
  fetchMensajes: (ids: string[]) => Promise<{ conversacion_id: string; contenido: string }[]>
): Promise<ConversacionRow[]> {
  const pendientes = conversaciones.filter(
    (c) => !c.titulo?.trim() || c.titulo === "Nueva consulta"
  );
  if (!pendientes.length) return conversaciones;

  const mensajes = await fetchMensajes(pendientes.map((c) => c.id));
  const primerMensaje = new Map<string, string>();
  for (const m of mensajes) {
    if (!primerMensaje.has(m.conversacion_id)) {
      primerMensaje.set(m.conversacion_id, m.contenido);
    }
  }

  return conversaciones.map((c) => {
    if (c.titulo?.trim() && c.titulo !== "Nueva consulta") return c;
    const contenido = primerMensaje.get(c.id);
    return {
      ...c,
      titulo: contenido ? generarTituloConversacion(contenido) : c.titulo || "Nueva consulta",
    };
  });
}
