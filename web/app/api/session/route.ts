import { NextRequest, NextResponse } from "next/server";
import { getUser, ensureCliente } from "@/lib/auth";
import { logRequest } from "@/lib/logger";

export const runtime = "nodejs";

// Tras el login, el frontend llama aquí para obtener (o crear) su cliente_id.
export async function POST(req: NextRequest) {
  const startTime = Date.now();
  const user = await getUser(req);
  let status = 200;
  let userEmail = user?.email || "";
  let clienteId = "";

  if (!user) {
    status = 401;
    const res = NextResponse.json({ error: "No autenticado" }, { status: 401 });
    logRequest("/api/session", "POST", status, startTime);
    return res;
  }

  try {
    clienteId = await ensureCliente(user);
    status = 200;
    return NextResponse.json({ cliente_id: clienteId, email: user.email });
  } catch (e) {
    status = 500;
    return NextResponse.json(
      { error: "No se pudo inicializar el cliente", detail: String(e) },
      { status: 500 }
    );
  } finally {
    logRequest("/api/session", "POST", status, startTime, {
      email: userEmail,
      cliente_id: clienteId,
    });
  }
}
