# TodoPM Admin - primeros archivos

## Archivos incluidos
- `admin.html`: pantalla de inicio de sesión y panel de administración.
- `js/supabase.js`: conexión con el proyecto Supabase usando la Publishable key.
- `js/admin.js`: inicio de sesión, comprobación de administrador, carga de productos, edición, eliminación y subida de imágenes.
- `admin-setup.sql`: SQL para autorizar el usuario administrador si aún no está autorizado.

## Cómo subir a GitHub
1. Abre tu repositorio `todopm`.
2. Usa **Add file > Upload files**.
3. Sube `admin.html` a la raíz del repositorio.
4. Sube la carpeta `js` completa, manteniendo ambos archivos dentro de `js/`.
5. Si hace falta, ejecuta `admin-setup.sql` en Supabase SQL Editor.
6. Haz Commit changes. Netlify desplegará los cambios automáticamente.

## Acceso
Abre `https://TU-SITIO.netlify.app/admin.html` e inicia sesión con el usuario creado en Supabase Authentication.

## Requisitos de Supabase
- Tablas `products` y `admin_users` creadas.
- RLS y políticas de `products`/`admin_users` configuradas.
- Función `public.is_admin()` disponible.
- Usuario administrador registrado en `public.admin_users`.
- Bucket público `product-images`.
- Políticas de Storage `TodoPM admins can view/upload/update/delete images`.

La Publishable key incluida en `js/supabase.js` está diseñada para frontend. Nunca pongas una `sb_secret_` o `service_role` en estos archivos.

## Importante
El formulario guarda imágenes en Storage y sus URL públicas en `products.image_urls`.
La importación automática desde AliExpress no está implementada todavía: este primer panel permite pegar y guardar el enlace del proveedor, completar los datos manualmente y subir varias fotos. La extracción automática se añadirá después mediante una API/backend compatible; no se debe depender del scraping del navegador.


## Módulo de investigación
El repositorio incluye ahora `research.html` y `js/research.js`. Consulta
`README-INVESTIGADOR.md` para ejecutar la migración SQL, desplegar la Edge Function
`research-products` y configurar los secretos de Scrape.ly.
