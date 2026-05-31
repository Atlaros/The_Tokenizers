// Actualiza perfil del cliente en Supabase. Solo usa $input (misma rama que Responder).
const out = $input.first().json;
const cliente_id = out.cliente_id;
const mensaje = out.mensaje_usuario || "";
const respuesta = out.respuesta || "";
let perfil = out.perfil_actual && typeof out.perfil_actual === "object" ? out.perfil_actual : {};

if (!cliente_id) {
  return [{ json: { perfil_actualizado: false, motivo: "sin cliente_id" } }];
}

const model = $env.GROQ_MODEL_FAST || "llama-3.1-8b-instant";
const systemPrompt =
  "Eres un extractor de perfil de cliente. Recibes el PERFIL ACTUAL (JSON) y el ultimo intercambio. " +
  "Devuelve SOLO el objeto JSON del perfil ACTUALIZADO. REGLA ESTRICTA: agrega un dato SOLO si el USUARIO lo dijo EXPLICITAMENTE. " +
  "NUNCA infieras regimen, actividad ni datos a partir de pistas vagas. Si el usuario no indico un campo, NO lo incluyas. " +
  "No elimines datos existentes salvo correccion explicita. Claves posibles: nombre, tipo, actividad, regimen, nit, objetivo, notas.";

try {
  const groq = await this.helpers.httpRequest({
    method: "POST",
    url: "https://api.groq.com/openai/v1/chat/completions",
    headers: {
      Authorization: `Bearer ${$env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: {
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `PERFIL ACTUAL: ${JSON.stringify(perfil)}\nUSUARIO: ${mensaje}\nRESPUESTA: ${respuesta}`,
        },
      ],
    },
    json: true,
  });

  const raw = groq?.choices?.[0]?.message?.content;
  if (raw) {
    try {
      perfil = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch {
      /* conserva perfil anterior si Groq no devolvió JSON válido */
    }
  }
} catch {
  return [{ json: { perfil_actualizado: false, motivo: "groq_perfil_fallo" } }];
}

try {
  await this.helpers.httpRequest({
    method: "PATCH",
    url: `${$env.SUPABASE_URL}/rest/v1/clientes?id=eq.${cliente_id}`,
    headers: {
      apikey: $env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${$env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: { perfil },
    json: true,
  });
  return [{ json: { perfil_actualizado: true } }];
} catch {
  return [{ json: { perfil_actualizado: false, motivo: "supabase_patch_fallo" } }];
}
