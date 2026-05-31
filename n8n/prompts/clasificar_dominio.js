// Clasificador: Groq o Cohere (modelo chico) + fallback regex local.
async function chatCompletion(ctx, opts) {
  const provider = (opts.provider || "groq").toLowerCase();
  const retries = opts.retries ?? 2;
  let errMsg = "";
  for (let i = 0; i < retries; i++) {
    try {
      if (provider === "cohere") {
        const data = await ctx.helpers.httpRequest({
          method: "POST",
          url: "https://api.cohere.com/v2/chat",
          headers: {
            Authorization: `Bearer ${$env.COHERE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: {
            model: opts.model || $env.COHERE_MODEL_CLASSIFIER || "command-r7b-12-2024",
            messages: [{ role: "user", content: opts.prompt }],
            temperature: 0,
            max_tokens: 16,
          },
          json: true,
        });
        const text = (data.message?.content || [])
          .filter((c) => c.type === "text")
          .map((c) => c.text)
          .join("")
          .trim()
          .toLowerCase();
        return { text };
      }
      const data = await ctx.helpers.httpRequest({
        method: "POST",
        url: "https://api.groq.com/openai/v1/chat/completions",
        headers: {
          Authorization: `Bearer ${$env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: {
          model: opts.model || $env.GROQ_MODEL_CLASSIFIER || "llama-3.1-8b-instant",
          temperature: 0,
          max_tokens: 16,
          messages: [{ role: "user", content: opts.prompt }],
        },
        json: true,
      });
      return { text: (data?.choices?.[0]?.message?.content || "").trim().toLowerCase() };
    } catch (e) {
      errMsg = e.message || String(e);
      if (/429|rate limit/i.test(errMsg) && i < retries - 1) {
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      break;
    }
  }
  return { text: null, error: errMsg };
}

function clasificarRegex(mensaje) {
  const m = String(mensaje || "").toLowerCase();
  const tAud = /auditor|auditoria|nia\b|control interno|dictamen|materialidad|papeles de trabajo|aseguramiento/;
  const tTri = /iva\b|iue\b|impuesto|tribut|sin\b|nit\b|rau\b|rts\b|sti\b|factur|declar|rc-iva|retenci|ley 843|24051|no deducib|contingenc|regimen/;
  if (tAud.test(m) && !tTri.test(m)) return "auditoria";
  if (tTri.test(m)) return "tributario";
  return "general";
}

const mapaFiltro = { tributario: null, auditoria: "norma_auditoria", general: null };
const entrada = $("Validar entrada").first().json;
const mensajeCrudo = entrada.mensaje || "";
const mensaje = mensajeCrudo
  .replace(/\[DOCUMENTO ADJUNTO[\s\S]*/i, "")
  .slice(0, 800);

const baseOut = {
  mensaje: mensajeCrudo,
  conversacion_id: entrada.conversacion_id,
  cliente_id: entrada.cliente_id,
};

let provider = ($env.LLM_CLASSIFIER_PROVIDER || "groq").toLowerCase();
if (provider === "local") {
  const dominio = clasificarRegex(mensaje);
  return [{ json: { ...baseOut, dominio, filtro_tipo: mapaFiltro[dominio], clasificador: "local" } }];
}

const prompt = `Clasifica la consulta en UNA sola palabra: tributario, auditoria o general.
- tributario: impuestos, IVA, IUE, SIN, NIT, regimen, facturacion
- auditoria: auditoria, NIA, materialidad, controles (sin foco tributario puro)
- general: resto
Responde SOLO una palabra.

Consulta: ${mensaje}`;

let dominio = null;
let r = await chatCompletion(this, { provider, prompt });
if (r.text) {
  if (r.text.includes("tributario")) dominio = "tributario";
  else if (r.text.includes("auditoria")) dominio = "auditoria";
  else if (r.text.includes("general")) dominio = "general";
}

if (!dominio) {
  const alt = provider === "cohere" ? "groq" : "cohere";
  const altKey = alt === "cohere" ? $env.COHERE_API_KEY : $env.GROQ_API_KEY;
  if (altKey) {
    r = await chatCompletion(this, { provider: alt, prompt });
    if (r.text?.includes("tributario")) dominio = "tributario";
    else if (r.text?.includes("auditoria")) dominio = "auditoria";
    else if (r.text?.includes("general")) dominio = "general";
  }
}

if (!dominio) dominio = clasificarRegex(mensaje);

return [{ json: { ...baseOut, dominio, filtro_tipo: mapaFiltro[dominio], clasificador: provider } }];
