// Especialista: Groq o Cohere (configurable) + fallback al otro proveedor si hay 429.
async function chatCompletion(ctx, opts) {
  const provider = (opts.provider || "groq").toLowerCase();
  const retries = opts.retries ?? 3;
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
            model: opts.model || $env.COHERE_MODEL || "command-r-plus-08-2024",
            messages: (opts.messages || []).map((m) => ({
              role: m.role,
              content: String(m.content || ""),
            })),
            temperature: opts.temperature ?? 0.15,
            max_tokens: opts.maxTokens ?? 4096,
          },
          json: true,
        });
        const text = (data.message?.content || [])
          .filter((c) => c.type === "text")
          .map((c) => c.text)
          .join("");
        return { text, provider: "cohere" };
      }
      const data = await ctx.helpers.httpRequest({
        method: "POST",
        url: "https://api.groq.com/openai/v1/chat/completions",
        headers: {
          Authorization: `Bearer ${$env.GROQ_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: {
          model:
            opts.model ||
            $env.GROQ_MODEL_SPECIALIST ||
            $env.GROQ_MODEL ||
            "llama-3.3-70b-versatile",
          temperature: opts.temperature ?? 0.15,
          max_tokens: opts.maxTokens ?? 4096,
          messages: opts.messages || [],
        },
        json: true,
      });
      return {
        text: data?.choices?.[0]?.message?.content || "",
        provider: "groq",
      };
    } catch (e) {
      errMsg = e.message || String(e);
      if (/429|rate limit|too many/i.test(errMsg) && i < retries - 1) {
        await new Promise((r) => setTimeout(r, 4000 * (i + 1)));
        continue;
      }
      break;
    }
  }
  return { text: null, error: errMsg, provider };
}

function generarTitulo(mensaje) {
  let t = String(mensaje || "").trim();
  t = t.replace(/\[DOCUMENTO ADJUNTO[^\]]*\][\s\S]*/i, "").trim();
  t = t.replace(/\(Analiza (?:este documento|todos los documentos)[\s\S]*/i, "").trim();
  t = t.replace(/"""[\s\S]*?"""/g, "").trim();
  t = t.replace(/\s+/g, " ").trim();
  if (t.length < 4) t = "Consulta tributaria";
  if (t.length > 55) t = t.slice(0, 52).trim() + "…";
  return t;
}

const input = $input.first().json;
const {
  messages,
  fuentes = [],
  dominio,
  conversacion_id,
  cliente_id,
  mensaje,
  es_nueva_conversacion,
  perfil_actual = {},
} = input;

const primary = ($env.LLM_SPECIALIST_PROVIDER || "cohere").toLowerCase();
const fallback = primary === "cohere" ? "groq" : "cohere";
const modelPrimary =
  primary === "cohere"
    ? $env.COHERE_MODEL || "command-r-plus-08-2024"
    : $env.GROQ_MODEL_SPECIALIST || $env.GROQ_MODEL || "llama-3.3-70b-versatile";
const modelFallback =
  fallback === "cohere"
    ? $env.COHERE_MODEL || "command-r-plus-08-2024"
    : $env.GROQ_MODEL_SPECIALIST || "llama-3.1-70b-versatile";

let result = await chatCompletion(this, {
  provider: primary,
  model: modelPrimary,
  messages,
  temperature: 0.15,
  maxTokens: 4096,
});

if (!result.text && result.error) {
  const altKey = fallback === "cohere" ? $env.COHERE_API_KEY : $env.GROQ_API_KEY;
  if (altKey) {
    result = await chatCompletion(this, {
      provider: fallback,
      model: modelFallback,
      messages,
      temperature: 0.15,
      maxTokens: 4096,
      retries: 2,
    });
  }
}

let respuesta = result.text;
if (!respuesta) {
  const err = result.error || "";
  if (/429|rate limit|too many/i.test(err)) {
    respuesta =
      "El servicio de IA alcanzó el límite de uso (429). Espera 30–60 segundos y vuelve a intentar.";
  } else {
    respuesta =
      "No se pudo generar respuesta en este momento." +
      (err ? " Detalle: " + err.slice(0, 150) : "");
  }
}

return [
  {
    json: {
      conversacion_id,
      dominio,
      respuesta,
      fuentes: Array.isArray(fuentes) ? fuentes : [],
      titulo: es_nueva_conversacion ? generarTitulo(mensaje) : undefined,
      mensaje_usuario: mensaje,
      cliente_id,
      perfil_actual,
      llm_proveedor: result.provider || primary,
    },
  },
];
