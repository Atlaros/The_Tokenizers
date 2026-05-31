// Contexto legal desde Supabase SIN embedding en chat.
// Los vectores se generan solo en ingest/ (ingest.py, scrape.py).
// Aquí se filtra por tipo (clasificador) y se devuelven chunks de normativa.
const src = $input.first().json;
const filtro_tipo = src.filtro_tipo ?? null;
const dominio = src.dominio || "general";

let tipoQuery = "";
if (filtro_tipo) {
  tipoQuery = `tipo=eq.${encodeURIComponent(filtro_tipo)}`;
} else if (dominio === "tributario") {
  tipoQuery = "tipo=in.(ley,rnd,decreto)";
} else if (dominio === "auditoria") {
  tipoQuery = "tipo=eq.norma_auditoria";
} else {
  tipoQuery = "tipo=in.(ley,rnd,decreto,norma_auditoria)";
}

const url =
  `${$env.SUPABASE_URL}/rest/v1/documentos?select=id,titulo,fuente,tipo,articulo,contenido` +
  `&${tipoQuery}&limit=5&order=created_at.desc`;

let docs = [];
try {
  const raw = await this.helpers.httpRequest({
    method: "GET",
    url,
    headers: {
      apikey: $env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${$env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
    json: true,
  });
  docs = Array.isArray(raw) ? raw : raw ? [raw] : [];
} catch {
  docs = [];
}

if (!docs.length) {
  return [{ json: { contenido: null, _rag_vacio: true } }];
}

return docs.map((d) => ({
  json: {
    ...d,
    similitud: null,
    _recuperacion: "por_tipo_sin_embedding",
  },
}));
