// Llamada Groq + respuesta al webhook. Usa SOLO $input (sale de Construir prompt especialista).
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

const model =
  $env.GROQ_MODEL_SPECIALIST ||
  $env.GROQ_MODEL ||
  "llama-3.3-70b-versatile";
const apiKey = $env.GROQ_API_KEY;

let groqJson = {};
let errMsg = "";

for (let intento = 0; intento < 3; intento++) {
  try {
    groqJson = await this.helpers.httpRequest({
      method: "POST",
      url: "https://api.groq.com/openai/v1/chat/completions",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: {
        model,
        temperature: 0.15,
        max_tokens: 4096,
        messages,
      },
      json: true,
    });
    errMsg = "";
    break;
  } catch (e) {
    errMsg = e.message || String(e);
    const es429 = /429|rate limit|too many/i.test(errMsg);
    if (es429 && intento < 2) {
      await new Promise((r) => setTimeout(r, 5000 * (intento + 1)));
      continue;
    }
    break;
  }
}

let respuesta = groqJson?.choices?.[0]?.message?.content;
if (!respuesta) {
  if (/429|rate limit|too many/i.test(errMsg)) {
    respuesta =
      "El servicio de IA alcanzó el límite de uso (Groq 429). Espera 30–60 segundos y vuelve a intentar.";
  } else {
    respuesta =
      "No se pudo generar respuesta en este momento." +
      (errMsg ? " Detalle: " + errMsg.slice(0, 150) : "");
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
    },
  },
];
