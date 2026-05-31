import { NextRequest, NextResponse } from "next/server";

// Proxy seguro: el navegador llama a /api/chat (mismo origen) y este
// servidor reenvía a n8n con el secreto. Así la URL y el secreto NUNCA
// llegan al cliente y se evitan problemas de CORS.
export async function POST(req: NextRequest) {
  const url = process.env.N8N_WEBHOOK_URL;
  const secret = process.env.N8N_SHARED_SECRET;
  const clienteId = process.env.CLIENTE_ID_DEMO;

  if (!url || !secret) {
    return NextResponse.json(
      { error: "Falta configurar N8N_WEBHOOK_URL o N8N_SHARED_SECRET en .env.local" },
      { status: 500 }
    );
  }

  let mensaje = "";
  let conversacion_id: string | undefined;
  let docTexto = "";
  let docNombre = "";
  try {
    const body = await req.json();
    mensaje = (body.mensaje || "").toString().slice(0, 4000);
    conversacion_id = body.conversacion_id || undefined;
    docTexto = (body.documento_texto || "").toString();
    docNombre = (body.documento_nombre || "").toString();
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }
  if (!mensaje.trim() && !docTexto.trim()) {
    return NextResponse.json({ error: "El mensaje no puede estar vacío" }, { status: 400 });
  }

  // Adjunta el contenido del documento como contexto para que el agente lo audite.
  if (docTexto.trim()) {
    mensaje =
      `${mensaje}\n\n[DOCUMENTO ADJUNTO POR EL USUARIO: ${docNombre}]\n` +
      `"""\n${docTexto}\n"""\n` +
      `(Analiza este documento como parte de la consulta.)`;
  }

  try {
    const r = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-auditoria-secret": secret,
      },
      body: JSON.stringify({ cliente_id: clienteId, mensaje, conversacion_id, secret }),
      // El pipeline (embeddings + RAG + 2x LLM) puede tardar varios segundos
      signal: AbortSignal.timeout(60000),
    });

    if (!r.ok) {
      const detail = (await r.text()).slice(0, 300);
      return NextResponse.json(
        { error: `El orquestador respondió ${r.status}`, detail },
        { status: 502 }
      );
    }
    const data = await r.json();
    return NextResponse.json(data);
  } catch (e: unknown) {
    return NextResponse.json(
      { error: "No se pudo conectar con el orquestador (n8n)", detail: String(e) },
      { status: 502 }
    );
  }
}
