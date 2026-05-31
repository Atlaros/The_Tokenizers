import { NextRequest } from "next/server";

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

type AuthUser = { id: string; email?: string };

/** Verifica el token de Supabase del header Authorization y devuelve el usuario. */
export async function getUser(req: NextRequest): Promise<AuthUser | null> {
  const auth = req.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: SERVICE_KEY },
  });
  if (!r.ok) return null;
  const u = await r.json();
  return u?.id ? { id: u.id, email: u.email } : null;
}

const sbHeaders = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

/** Devuelve el cliente_id del usuario; lo crea (con su organización) si es su primer ingreso. */
export async function ensureCliente(user: AuthUser): Promise<string> {
  // ¿Ya existe un cliente para este usuario?
  const q = await fetch(
    `${SUPABASE_URL}/rest/v1/clientes?auth_user_id=eq.${user.id}&select=id&limit=1`,
    { headers: sbHeaders }
  );
  const rows = await q.json();
  if (Array.isArray(rows) && rows[0]?.id) return rows[0].id;

  // Crear organización propia del usuario
  const orgResp = await fetch(`${SUPABASE_URL}/rest/v1/organizaciones`, {
    method: "POST",
    headers: { ...sbHeaders, Prefer: "return=representation" },
    body: JSON.stringify({ nombre: user.email || "Usuario" }),
  });
  const org = (await orgResp.json())[0];

  // Crear el cliente vinculado al usuario autenticado
  const cliResp = await fetch(`${SUPABASE_URL}/rest/v1/clientes`, {
    method: "POST",
    headers: { ...sbHeaders, Prefer: "return=representation" },
    body: JSON.stringify({
      org_id: org.id,
      auth_user_id: user.id,
      nombre: user.email || "Usuario",
      email: user.email,
    }),
  });
  const cli = (await cliResp.json())[0];
  return cli.id;
}

export { SUPABASE_URL, sbHeaders };
