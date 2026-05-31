import { NextRequest, NextResponse } from "next/server";
import { getUser, ensureCliente } from "@/lib/auth";
import { logRequest } from "@/lib/logger";

export const runtime = "nodejs";

// Proxy seguro: el navegador llama a /api/chat (mismo origen) y este
// servidor reenvía a n8n con el secreto. Así la URL y el secreto NUNCA
// llegan al cliente y se evitan problemas de CORS.
export async function POST(req: NextRequest) {
  const startTime = Date.now();
  const url = process.env.N8N_WEBHOOK_URL;
  const secret = process.env.N8N_SHARED_SECRET;
  let status = 200;
  let userEmail = "";
  let clienteId = process.env.CLIENTE_ID_DEMO;
  let conversacionId: string | undefined;

  try {
    if (!url || !secret) {
      status = 500;
      return NextResponse.json(
        { error: "Falta configurar N8N_WEBHOOK_URL o N8N_SHARED_SECRET en .env.local" },
        { status: 500 }
      );
    }

    // Cliente del usuario autenticado; si no hay login, usa el cliente demo.
    const user = await getUser(req);
    if (user) {
      userEmail = user.email || "";
      try {
        clienteId = await ensureCliente(user);
      } catch {
        /* usa el demo como fallback */
      }
    }

    let mensaje = "";
    let docTexto = "";
    let docNombre = "";
    try {
      const body = await req.json();
      mensaje = (body.mensaje || "").toString().slice(0, 4000);
      conversacionId = body.conversacion_id || undefined;
      docTexto = (body.documento_texto || "").toString();
      docNombre = (body.documento_nombre || "").toString();
    } catch {
      status = 400;
      return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
    }
    if (!mensaje.trim() && !docTexto.trim()) {
      status = 400;
      return NextResponse.json({ error: "El mensaje no puede estar vacío" }, { status: 400 });
    }

    // Adjunta el contenido del documento como contexto para que el agente lo audite.
    if (docTexto.trim()) {
      mensaje =
        `${mensaje}\n\n[DOCUMENTO ADJUNTO POR EL USUARIO: ${docNombre}]\n` +
        `"""\n${docTexto}\n"""\n` +
        `(Analiza este documento como parte de la consulta.)`;
    }

    const r = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-auditoria-secret": secret,
      },
      body: JSON.stringify({ cliente_id: clienteId, mensaje, conversacion_id: conversacionId, secret }),
      // El pipeline (embeddings + RAG + 2x LLM) puede tardar varios segundos
      signal: AbortSignal.timeout(60000),
    });

    if (!r.ok) {
      const detail = (await r.text()).slice(0, 300);
      status = 502;
      return NextResponse.json(
        { error: `El orquestador respondió ${r.status}`, detail },
        { status: 502 }
      );
    }
    const data = await r.json();

    // Obtener los IDs de los mensajes insertados por n8n en Supabase
    if (data.conversacion_id) {
      try {
        const msgResp = await fetch(
          `${process.env.SUPABASE_URL}/rest/v1/mensajes?conversacion_id=eq.${data.conversacion_id}&order=created_at.desc&limit=2&select=id,rol`,
          {
            headers: {
              apikey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
              Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`,
            },
          }
        );
        if (msgResp.ok) {
          const msgs = await msgResp.json();
          const assistantMsg = msgs.find((m: { rol: string }) => m.rol === "assistant");
          const userMsg = msgs.find((m: { rol: string }) => m.rol === "user");
          if (assistantMsg) data.assistant_message_id = assistantMsg.id;
          if (userMsg) data.user_message_id = userMsg.id;
        }
      } catch (err) {
        console.error("Error al buscar IDs de mensajes:", err);
      }
    }

    status = 200;
    return NextResponse.json(data);
  } catch (e: unknown) {
    status = 502;
    return NextResponse.json(
      { error: "No se pudo conectar con el orquestador (n8n)", detail: String(e) },
      { status: 502 }
    );
  } finally {
    logRequest("/api/chat", "POST", status, startTime, {
      email: userEmail,
      cliente_id: clienteId,
      conversacion_id: conversacionId || "nueva",
    });
  }
}
