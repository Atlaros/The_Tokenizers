-- ════════════════════════════════════════════════════════════════
-- AuditorIA · 05_perfil.sql
-- Memoria de cliente: perfil persistente para reconocer al usuario
-- (nuevo vs recurrente) y no volver a pedir los mismos datos.
-- Ejecutar en el SQL Editor de Supabase.
-- ════════════════════════════════════════════════════════════════

alter table public.clientes
    add column if not exists perfil jsonb not null default '{}'::jsonb;

comment on column public.clientes.perfil is
    'Memoria estructurada del cliente (tipo, actividad, regimen, nit, objetivo, notas). La actualiza el agente.';
