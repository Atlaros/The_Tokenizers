import { NextRequest, NextResponse } from "next/server";
import { getUser, ensureCliente, SUPABASE_URL, sbHeaders } from "@/lib/auth";
import { enrichTitulosConversaciones } from "@/lib/conversaciones";
import { logRequest } from "@/lib/logger";

export const runtime = "nodejs";

// GET /api/history            -> lista de conversaciones del usuario
// GET /api/history?conv=<id>  -> mensajes de esa conversación
// DELETE /api/history?conv=<id> -> elimina conversación (y mensajes en cascada)
export async function GET(req: NextRequest) {
  const startTime = Date.now();
  const user = await getUser(req);
  let status = 200;
  let userEmail = user?.email || "";

  if (!user) {
    status = 401;
    const res = NextResponse.json({ error: "No autenticado" }, { status: 401 });
    logRequest("/api/history", "GET", status, startTime);
    return res;
  }

  const clienteId = await ensureCliente(user);
  const conv = req.nextUrl.searchParams.get("conv");

  try {
    if (conv) {
      // Verifica que la conversación pertenezca al usuario
      const ok = await fetch(
        `${SUPABASE_URL}/rest/v1/conversaciones?id=eq.${conv}&cliente_id=eq.${clienteId}&select=id&limit=1`,
        { headers: sbHeaders }
      );
      if (!((await ok.json())?.length)) {
        status = 404;
        return NextResponse.json({ error: "No encontrada" }, { status: 404 });
      }
      const r = await fetch(
        `${SUPABASE_URL}/rest/v1/mensajes?conversacion_id=eq.${conv}&order=created_at.asc&select=id,rol,contenido,fuentes,feedback`,
        { headers: sbHeaders }
      );
      status = 200;
      return NextResponse.json({ mensajes: await r.json() });
    }

    const r = await fetch(
      `${SUPABASE_URL}/rest/v1/conversaciones?cliente_id=eq.${clienteId}&order=created_at.desc&select=id,titulo,created_at&limit=50`,
      { headers: sbHeaders }
    );
    const conversaciones = await r.json();
    const enriquecidas = await enrichTitulosConversaciones(conversaciones, async (ids) => {
      if (!ids.length) return [];
      const q = await fetch(
        `${SUPABASE_URL}/rest/v1/mensajes?conversacion_id=in.(${ids.join(",")})&rol=eq.user&order=created_at.asc&select=conversacion_id,contenido`,
        { headers: sbHeaders }
      );
      return q.json();
    });
    status = 200;
    return NextResponse.json({ conversaciones: enriquecidas });
  } catch (e) {
    status = 500;
    return NextResponse.json({ error: "Error al leer historial", detail: String(e) }, { status: 500 });
  } finally {
    logRequest("/api/history", "GET", status, startTime, {
      email: userEmail,
      cliente_id: clienteId,
      conversacion_id: conv || "lista",
    });
  }
}

export async function DELETE(req: NextRequest) {
  const startTime = Date.now();
  const user = await getUser(req);
  let status = 200;
  let userEmail = user?.email || "";

  if (!user) {
    status = 401;
    const res = NextResponse.json({ error: "No autenticado" }, { status: 401 });
    logRequest("/api/history", "DELETE", status, startTime);
    return res;
  }

  const conv = req.nextUrl.searchParams.get("conv");
  if (!conv) {
    status = 400;
    const res = NextResponse.json({ error: "Falta el parámetro conv" }, { status: 400 });
    logRequest("/api/history", "DELETE", status, startTime, { email: userEmail });
    return res;
  }

  const clienteId = await ensureCliente(user);

  try {
    const ok = await fetch(
      `${SUPABASE_URL}/rest/v1/conversaciones?id=eq.${conv}&cliente_id=eq.${clienteId}&select=id&limit=1`,
      { headers: sbHeaders }
    );
    const rows = await ok.json();
    if (!Array.isArray(rows) || !rows.length) {
      status = 200;
      return NextResponse.json({ ok: true, already_deleted: true });
    }

    const del = await fetch(`${SUPABASE_URL}/rest/v1/conversaciones?id=eq.${conv}`, {
      method: "DELETE",
      headers: { ...sbHeaders, Prefer: "return=minimal" },
    });
    if (!del.ok) {
      const detail = (await del.text()).slice(0, 300);
      status = 502;
      return NextResponse.json({ error: "No se pudo eliminar", detail }, { status: 502 });
    }

    status = 200;
    return NextResponse.json({ ok: true });
  } catch (e) {
    status = 500;
    return NextResponse.json({ error: "Error al eliminar", detail: String(e) }, { status: 500 });
  } finally {
    logRequest("/api/history", "DELETE", status, startTime, {
      email: userEmail,
      cliente_id: clienteId,
      conversacion_id: conv,
    });
  }
}
