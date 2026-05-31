// RAG semántico en chat: embedding de la CONSULTA + match_documentos en Supabase.
// Los embeddings de la normativa se crean solo en ingest/ (manual: ingest.py, scrape.py).
// No se escribe en la base vectorial desde el chat.
const src = $input.first().json;
const filtro_tipo = src.filtro_tipo ?? null;

// Para buscar leyes: la pregunta del usuario, sin el bloque de PDF adjunto (más rápido y preciso).
let textoConsulta = String(src.mensaje || "")
  .replace(/\[DOCUMENTO ADJUNTO[\s\S]*/i, "")
  .trim();
if (!textoConsulta) textoConsulta = String(src.mensaje || "").slice(0, 800);
textoConsulta = textoConsulta.slice(0, 2000);

if (!textoConsulta) {
  throw new Error("RAG: falta texto de consulta para búsqueda semántica");
}

const embRes = await this.helpers.httpRequest({
  method: "POST",
  url: `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${$env.GOOGLE_API_KEY}`,
  headers: { "Content-Type": "application/json" },
  body: {
    model: "models/gemini-embedding-001",
    taskType: "RETRIEVAL_QUERY",
    outputDimensionality: 768,
    content: { parts: [{ text: textoConsulta }] },
  },
  json: true,
});

const query_embedding = embRes?.embedding?.values;
if (!query_embedding || !query_embedding.length) {
  throw new Error("RAG: embedding vacío de Gemini");
}

let docs = [];
try {
  const raw = await this.helpers.httpRequest({
    method: "POST",
    url: `${$env.SUPABASE_URL}/rest/v1/rpc/match_documentos`,
    headers: {
      apikey: $env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${$env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: {
      query_embedding,
      match_count: 5,
      filtro_tipo,
      similitud_minima: 0.3,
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

return docs.map((d) => ({ json: d }));
