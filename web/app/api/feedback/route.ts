import { NextRequest, NextResponse } from "next/server";
import { getUser, ensureCliente, SUPABASE_URL, sbHeaders } from "@/lib/auth";
import { logRequest } from "@/lib/logger";

export const runtime = "nodejs";

// POST /api/feedback
// Registra el feedback (like/dislike/null) del usuario para un mensaje
export async function POST(req: NextRequest) {
  const startTime = Date.now();
  const user = await getUser(req);
  let status = 200;
  let userEmail = user?.email || "";
  let clienteId = "";
  let messageId = "";
  let feedback: "like" | "dislike" | null = null;

  if (!user) {
    status = 401;
    const res = NextResponse.json({ error: "No autenticado" }, { status: 401 });
    logRequest("/api/feedback", "POST", status, startTime);
    return res;
  }

  try {
    clienteId = await ensureCliente(user);

    try {
      const body = await req.json();
      messageId = body.messageId;
      feedback = body.feedback;
    } catch {
      status = 400;
      return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
    }

    if (!messageId) {
      status = 400;
      return NextResponse.json({ error: "Falta messageId" }, { status: 400 });
    }

    if (feedback !== "like" && feedback !== "dislike" && feedback !== null) {
      status = 400;
      return NextResponse.json({ error: "Feedback inválido" }, { status: 400 });
    }

    // 1. Verificar que el mensaje pertenezca a una conversación del cliente
    const msgCheck = await fetch(
      `${SUPABASE_URL}/rest/v1/mensajes?id=eq.${messageId}&select=id,conversacion_id`,
      { headers: sbHeaders }
    );
    const msgData = await msgCheck.json();
    if (!Array.isArray(msgData) || !msgData.length) {
      status = 404;
      return NextResponse.json({ error: "Mensaje no encontrado" }, { status: 404 });
    }

    const convId = msgData[0].conversacion_id;
    const convCheck = await fetch(
      `${SUPABASE_URL}/rest/v1/conversaciones?id=eq.${convId}&cliente_id=eq.${clienteId}&select=id`,
      { headers: sbHeaders }
    );
    const convData = await convCheck.json();
    if (!Array.isArray(convData) || !convData.length) {
      status = 403;
      return NextResponse.json({ error: "Acceso no autorizado" }, { status: 403 });
    }

    // 2. Actualizar el feedback en Supabase
    const updateResp = await fetch(
      `${SUPABASE_URL}/rest/v1/mensajes?id=eq.${messageId}`,
      {
        method: "PATCH",
        headers: {
          ...sbHeaders,
          Prefer: "return=representation",
        },
        body: JSON.stringify({ feedback }),
      }
    );

    if (!updateResp.ok) {
      const errorMsg = await updateResp.text();
      status = 500;
      return NextResponse.json({ error: "Error al actualizar feedback", detail: errorMsg }, { status: 500 });
    }

    status = 200;
    return NextResponse.json({ ok: true, feedback });
  } catch (e) {
    status = 500;
    return NextResponse.json({ error: "Error de servidor", detail: String(e) }, { status: 500 });
  } finally {
    logRequest("/api/feedback", "POST", status, startTime, {
      email: userEmail,
      cliente_id: clienteId,
      message_id: messageId,
      feedback,
    });
  }
}
