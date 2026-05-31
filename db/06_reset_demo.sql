-- Limpia el perfil del cliente demo (borra datos inferidos por error en pruebas).
update public.clientes set perfil = '{}'::jsonb
where id = '00000000-0000-0000-0000-0000000000aa';
