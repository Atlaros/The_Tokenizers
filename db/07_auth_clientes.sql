-- ════════════════════════════════════════════════════════════════
-- AuditorIA · 07_auth_clientes.sql
-- Soporte para login multiusuario (Supabase Auth).
-- Cada usuario autenticado tendrá su propio cliente y organización,
-- creados automáticamente en su primer ingreso (vía API /session).
-- Ejecutar en el SQL Editor de Supabase.
-- ════════════════════════════════════════════════════════════════

-- El NIT puede ser nulo hasta que el usuario lo informe.
alter table public.clientes alter column nit drop not null;

-- Título e índice para listar el historial de conversaciones por fecha.
create index if not exists idx_conv_cliente_fecha
    on public.conversaciones (cliente_id, created_at desc);

-- Permite buscar el cliente por su usuario de Supabase Auth.
create unique index if not exists idx_clientes_auth_user
    on public.clientes (auth_user_id)
    where auth_user_id is not null;
