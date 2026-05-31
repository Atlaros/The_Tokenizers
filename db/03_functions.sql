-- ════════════════════════════════════════════════════════════════
-- AuditorIA · 03_functions.sql
-- Función RPC para búsqueda semántica (RAG) sobre la base legal.
-- Se invoca desde n8n vía:  POST /rest/v1/rpc/match_documentos
-- ════════════════════════════════════════════════════════════════

create or replace function public.match_documentos (
    query_embedding vector(768),
    match_count      int   default 5,
    filtro_tipo      text  default null,   -- opcional: 'ley' | 'rnd' | 'norma_auditoria'...
    similitud_minima float default 0.0     -- umbral 0..1 (coseno)
)
returns table (
    id          uuid,
    titulo      text,
    fuente      text,
    tipo        text,
    articulo    text,
    contenido   text,
    similitud   float
)
language sql
stable
as $$
    select
        d.id,
        d.titulo,
        d.fuente,
        d.tipo,
        d.articulo,
        d.contenido,
        1 - (d.embedding <=> query_embedding) as similitud
    from public.documentos d
    where d.embedding is not null
      and (filtro_tipo is null or d.tipo = filtro_tipo)
      and (1 - (d.embedding <=> query_embedding)) >= similitud_minima
    order by d.embedding <=> query_embedding   -- distancia coseno asc = más similar
    limit match_count;
$$;

-- Permisos: lectura para usuarios autenticados y service_role
grant execute on function public.match_documentos(vector, int, text, float) to anon, authenticated, service_role;
