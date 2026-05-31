-- ════════════════════════════════════════════════════════════════
-- AuditorIA · 01_schema.sql
-- Esquema base: multi-tenant, historial de cliente y base de
-- conocimiento vectorial (leyes/normas tributarias y de auditoría BO).
-- Ejecutar en el SQL Editor de Supabase (en orden: 01 -> 02 -> 03).
-- ════════════════════════════════════════════════════════════════

-- Extensiones necesarias
create extension if not exists "pgcrypto";   -- gen_random_uuid()
create extension if not exists "vector";      -- pgvector (búsqueda semántica)

-- ────────────────────────────────────────────────
-- Multi-tenant: una organización agrupa clientes/usuarios
-- ────────────────────────────────────────────────
create table if not exists public.organizaciones (
    id          uuid primary key default gen_random_uuid(),
    nombre      text not null,
    created_at  timestamptz not null default now()
);

-- ────────────────────────────────────────────────
-- Clientes / contribuyentes que consultan al agente
-- ────────────────────────────────────────────────
create table if not exists public.clientes (
    id              uuid primary key default gen_random_uuid(),
    org_id          uuid not null references public.organizaciones(id) on delete cascade,
    -- Vincula al usuario autenticado de Supabase Auth (para RLS en el frontend)
    auth_user_id    uuid,
    nombre          text not null,
    nit             text,
    -- Régimen tributario boliviano: 'general', 'rau', 'rts', 'sti', etc.
    regimen         text default 'general',
    email           text,
    created_at      timestamptz not null default now(),
    unique (org_id, nit)
);

-- ────────────────────────────────────────────────
-- Conversaciones (sesiones de chat por cliente)
-- ────────────────────────────────────────────────
create table if not exists public.conversaciones (
    id          uuid primary key default gen_random_uuid(),
    cliente_id  uuid not null references public.clientes(id) on delete cascade,
    titulo      text default 'Nueva consulta',
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);

-- ────────────────────────────────────────────────
-- Mensajes (turnos usuario/asistente). 'fuentes' guarda las
-- citas legales recuperadas por RAG para trazabilidad.
-- ────────────────────────────────────────────────
create table if not exists public.mensajes (
    id              uuid primary key default gen_random_uuid(),
    conversacion_id uuid not null references public.conversaciones(id) on delete cascade,
    rol             text not null check (rol in ('user', 'assistant', 'system')),
    contenido       text not null,
    fuentes         jsonb default '[]'::jsonb,
    tokens          int default 0,
    created_at      timestamptz not null default now()
);

-- ────────────────────────────────────────────────
-- Historial de estados contables del cliente (snapshots/periodos)
-- ────────────────────────────────────────────────
create table if not exists public.estados_contables (
    id          uuid primary key default gen_random_uuid(),
    cliente_id  uuid not null references public.clientes(id) on delete cascade,
    periodo     text not null,                 -- ej. '2025-Q1', '2025-05'
    tipo        text not null default 'balance', -- balance, eerr, iva, etc.
    datos       jsonb not null default '{}'::jsonb,
    created_at  timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════
-- BASE DE CONOCIMIENTO VECTORIAL
-- Chunks de leyes/normativas/auditoría de Bolivia + embedding.
-- Dimensión 768 = Google text-embedding-004. Si cambias de modelo,
-- ajusta la dimensión aquí Y en el script de ingesta.
-- ════════════════════════════════════════════════════════════════
create table if not exists public.documentos (
    id          uuid primary key default gen_random_uuid(),
    titulo      text not null,                  -- ej. 'Ley 843 - Texto Ordenado'
    fuente      text,                           -- URL o referencia de origen
    tipo        text not null default 'ley',    -- ley, rnd, decreto, norma_auditoria
    articulo    text,                           -- ej. 'Art. 8'
    contenido   text not null,                  -- chunk de texto
    embedding   vector(768),
    metadata    jsonb default '{}'::jsonb,
    created_at  timestamptz not null default now()
);

-- Índice vectorial para búsqueda por similitud coseno (IVFFlat).
-- 'lists' ~ sqrt(n_filas); 100 es buen valor para MVP.
create index if not exists idx_documentos_embedding
    on public.documentos
    using ivfflat (embedding vector_cosine_ops)
    with (lists = 100);

-- Índices de apoyo para consultas frecuentes
create index if not exists idx_clientes_org        on public.clientes(org_id);
create index if not exists idx_clientes_auth        on public.clientes(auth_user_id);
create index if not exists idx_conv_cliente         on public.conversaciones(cliente_id);
create index if not exists idx_mensajes_conv        on public.mensajes(conversacion_id);
create index if not exists idx_estados_cliente      on public.estados_contables(cliente_id);
create index if not exists idx_documentos_tipo      on public.documentos(tipo);
