-- ════════════════════════════════════════════════════════════════
-- AuditorIA · 02_rls.sql
-- Row Level Security (RLS) multi-tenant.
--
-- Modelo de acceso:
--  * Frontend (clave ANON + Supabase Auth) -> sujeto a estas políticas.
--    Un usuario solo ve los datos de su organización / sus clientes.
--  * n8n e ingesta (clave SERVICE_ROLE) -> bypassa RLS por diseño,
--    por eso el workflow SIEMPRE debe filtrar por cliente_id/org_id
--    de forma explícita en cada consulta.
--
-- La pertenencia se resuelve vía clientes.auth_user_id = auth.uid().
-- ════════════════════════════════════════════════════════════════

-- Activar RLS en todas las tablas con datos de cliente
alter table public.organizaciones    enable row level security;
alter table public.clientes           enable row level security;
alter table public.conversaciones     enable row level security;
alter table public.mensajes           enable row level security;
alter table public.estados_contables  enable row level security;
alter table public.documentos         enable row level security;

-- Helper: organizaciones a las que pertenece el usuario autenticado
-- (a través de los clientes vinculados a su auth_user_id).
create or replace function public.mis_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
    select distinct org_id
    from public.clientes
    where auth_user_id = auth.uid();
$$;

-- ───────────── organizaciones ─────────────
drop policy if exists org_select on public.organizaciones;
create policy org_select on public.organizaciones
    for select using (id in (select public.mis_org_ids()));

-- ───────────── clientes ─────────────
drop policy if exists clientes_select on public.clientes;
create policy clientes_select on public.clientes
    for select using (org_id in (select public.mis_org_ids()));

drop policy if exists clientes_modify on public.clientes;
create policy clientes_modify on public.clientes
    for all
    using (org_id in (select public.mis_org_ids()))
    with check (org_id in (select public.mis_org_ids()));

-- ───────────── conversaciones ─────────────
drop policy if exists conv_all on public.conversaciones;
create policy conv_all on public.conversaciones
    for all
    using (cliente_id in (
        select id from public.clientes where org_id in (select public.mis_org_ids())
    ))
    with check (cliente_id in (
        select id from public.clientes where org_id in (select public.mis_org_ids())
    ));

-- ───────────── mensajes ─────────────
drop policy if exists msg_all on public.mensajes;
create policy msg_all on public.mensajes
    for all
    using (conversacion_id in (
        select c.id from public.conversaciones c
        join public.clientes cl on cl.id = c.cliente_id
        where cl.org_id in (select public.mis_org_ids())
    ))
    with check (conversacion_id in (
        select c.id from public.conversaciones c
        join public.clientes cl on cl.id = c.cliente_id
        where cl.org_id in (select public.mis_org_ids())
    ));

-- ───────────── estados_contables ─────────────
drop policy if exists estados_all on public.estados_contables;
create policy estados_all on public.estados_contables
    for all
    using (cliente_id in (
        select id from public.clientes where org_id in (select public.mis_org_ids())
    ))
    with check (cliente_id in (
        select id from public.clientes where org_id in (select public.mis_org_ids())
    ));

-- ───────────── documentos (base de conocimiento) ─────────────
-- Las leyes/normas son públicas: cualquier usuario autenticado puede LEER.
-- La escritura queda solo para service_role (ingesta), no expuesta a anon.
drop policy if exists docs_read on public.documentos;
create policy docs_read on public.documentos
    for select using (auth.role() = 'authenticated');
