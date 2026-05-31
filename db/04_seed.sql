-- ════════════════════════════════════════════════════════════════
-- AuditorIA · 04_seed.sql  (opcional, para demo del hackathon)
-- Crea una organización y un cliente de prueba.
-- ════════════════════════════════════════════════════════════════

insert into public.organizaciones (id, nombre)
values ('00000000-0000-0000-0000-000000000001', 'Demo - The_Tokenizers')
on conflict (id) do nothing;

insert into public.clientes (id, org_id, nombre, nit, regimen, email)
values (
    '00000000-0000-0000-0000-0000000000aa',
    '00000000-0000-0000-0000-000000000001',
    'Agroindustria Demo SRL',
    '1023456789',
    'general',
    'demo@auditoria.bo'
)
on conflict (org_id, nit) do nothing;
