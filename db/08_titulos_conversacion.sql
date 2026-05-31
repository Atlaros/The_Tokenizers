-- Títulos automáticos para conversaciones a partir del primer mensaje del usuario.
-- Ejecutar en Supabase SQL Editor.

create or replace function public.generar_titulo_conversacion(contenido text)
returns text
language plpgsql
immutable
as $$
declare
    t text;
begin
    t := coalesce(contenido, '');
    -- Quitar bloques de documentos adjuntos (enviados por el frontend/n8n)
    t := regexp_replace(t, '\[DOCUMENTO ADJUNTO[^\]]*\][\s\S]*', '', 'i');
    t := regexp_replace(t, '\(Analiza este documento[\s\S]*', '', 'i');
    t := regexp_replace(t, '"""[\s\S]*?"""', '', 'g');
    t := regexp_replace(t, '\s+', ' ', 'g');
    t := trim(t);

    if length(t) < 4 then
        t := 'Consulta tributaria';
    end if;

    if length(t) > 55 then
        t := left(t, 52) || '…';
    end if;

    return t;
end;
$$;

create or replace function public.trg_titulo_conversacion()
returns trigger
language plpgsql
as $$
begin
    if new.rol = 'user' then
        update public.conversaciones
        set
            titulo = public.generar_titulo_conversacion(new.contenido),
            updated_at = now()
        where id = new.conversacion_id
          and (titulo is null or titulo = 'Nueva consulta');
    end if;
    return new;
end;
$$;

drop trigger if exists trg_titulo_conversacion on public.mensajes;

create trigger trg_titulo_conversacion
    after insert on public.mensajes
    for each row
    execute function public.trg_titulo_conversacion();

-- Conversaciones antiguas que siguen con el título por defecto
update public.conversaciones c
set
    titulo = public.generar_titulo_conversacion(m.contenido),
    updated_at = now()
from public.mensajes m
where m.conversacion_id = c.id
  and m.rol = 'user'
  and (c.titulo is null or c.titulo = 'Nueva consulta')
  and m.created_at = (
      select min(m2.created_at)
      from public.mensajes m2
      where m2.conversacion_id = c.id
        and m2.rol = 'user'
  );
