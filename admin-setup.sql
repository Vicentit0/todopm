-- Ejecuta una sola vez si tu usuario todavía no aparece en public.admin_users.
-- UUID obtenido de Authentication > Users para tu usuario de TodoPM.
INSERT INTO public.admin_users (user_id)
VALUES ('f96e4860-570f-47f2-8b36-b0948fdebbeb')
ON CONFLICT (user_id) DO NOTHING;

SELECT user_id, created_at FROM public.admin_users;
