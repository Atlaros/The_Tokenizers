// Copiar al inicio de nodos Code en n8n (no hay require entre archivos).
async function chatCompletion(ctx, opts) {
  const provider = (opts.provider || "groq").toLowerCase();
  const retries = opts.retries ?? 3;
  let errMsg = "";

  for (let i = 0; i < retries; i++) {
    try {
      if (provider === "cohere") {
        const key = $env.COHERE_API_KEY;
        if (!key) throw new Error("Falta COHERE_API_KEY");
        const data = await ctx.helpers.httpRequest({
          method: "POST",
          url: "https://api.cohere.com/v2/chat",
          headers: {
            Authorization: `Bearer ${key}`,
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
        return { text, raw: data, provider: "cohere" };
      }

      const key = $env.GROQ_API_KEY;
      if (!key) throw new Error("Falta GROQ_API_KEY");
      const data = await ctx.helpers.httpRequest({
        method: "POST",
        url: "https://api.groq.com/openai/v1/chat/completions",
        headers: {
          Authorization: `Bearer ${key}`,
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
        raw: data,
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

function otherProvider(p) {
  return p === "cohere" ? "groq" : "cohere";
}

function hasProviderKey(p) {
  return p === "cohere" ? !!$env.COHERE_API_KEY : !!$env.GROQ_API_KEY;
}
