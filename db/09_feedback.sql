-- ════════════════════════════════════════════════════════════════
-- AuditorIA · 09_feedback.sql
-- Agrega soporte para guardar likes y dislikes en los mensajes del asistente.
-- ════════════════════════════════════════════════════════════════

ALTER TABLE public.mensajes 
ADD COLUMN IF NOT EXISTS feedback text check (feedback in ('like', 'dislike'));

-- Comentario explicativo en la tabla
comment on column public.mensajes.feedback is 'Feedback del usuario sobre la respuesta del asistente (like/dislike)';
