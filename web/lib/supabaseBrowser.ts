"use client";

import { createClient } from "@supabase/supabase-js";

// Cliente de Supabase para el navegador (usa la clave anon, respeta RLS).
// Solo maneja autenticación; los datos sensibles pasan por las API routes.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabase = createClient(url, anon, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
