# TodoPM — módulo de investigación de productos

Este repositorio conserva el catálogo público, el administrador, las imágenes y la
conexión Supabase existentes. Se añadió un módulo independiente de investigación.

## Qué se añadió

- `research.html`: interfaz privada del investigador.
- `js/research.js`: interfaz, sesión y consulta de resultados.
- `supabase/migrations/20261210_todopm_research.sql`: crea las tablas nuevas
  `product_research_runs` y `product_candidates`; no modifica las tablas actuales.
- `supabase/functions/research-products/index.ts`: backend seguro que valida la
  sesión, comprueba `admin_users` y llama a la API de Scrape.ly.
- En `admin.html`: acceso directo al investigador.

## Arquitectura

`admin.html` / `research.html` → Supabase Auth → Supabase Edge Function →
Scrape.ly API → tablas nuevas de Supabase.

La clave de Scrape.ly y la clave `service_role` permanecen en secretos del backend.
Nunca se escriben en `js/` ni en el navegador.

## Pasos de instalación

### 1. Actualizar GitHub y Netlify

Sube el contenido completo de este repositorio a tu repositorio `todopm` y confirma
los cambios. Netlify debería publicar automáticamente los archivos estáticos.
No cambies las variables ni claves que ya utiliza `js/supabase.js`.

### 2. Crear las tablas nuevas

En Supabase → SQL Editor, ejecuta el archivo:

`supabase/migrations/20261210_todopm_research.sql`

Este SQL es aditivo: no borra ni reemplaza productos, usuarios, imágenes ni eventos.

### 3. Desplegar la función

Con Supabase CLI, desde la raíz del repositorio:

```bash
supabase functions deploy research-products
```

Si el proyecto no está enlazado localmente, primero usa `supabase link` con el
Project Reference que aparece en el panel de Supabase.

### 4. Configurar secretos

En Supabase → Edge Functions → Secrets, configura:

- `SCRAPELY_TOKEN`: token creado en Scrape.ly → Settings → API & Integrations.
- `SCRAPELY_ACTOR_ID`: ID o ID nombrado del Actor de Scrape.ly.
- `SCRAPELY_ACTOR_INPUT_TEMPLATE`: JSON de entrada exacto que exige ese Actor.

El runtime de Supabase proporciona `SUPABASE_URL`, `SUPABASE_ANON_KEY` y
`SUPABASE_SERVICE_ROLE_KEY` a las Edge Functions. Si tu entorno no los muestra como
variables disponibles, configúralos allí con los valores del proyecto TodoPM. Nunca
los agregues a archivos frontend o al repositorio.

`SCRAPELY_ACTOR_INPUT_TEMPLATE` permite usar variables `{{query}}` y `{{maxItems}}`.
Ejemplo ilustrativo, NO universal:

```json
{"searchQueries":["{{query}}"],"maxResults":{{maxItems}}}
```

El formato debe corresponder al esquema real del Actor elegido en Scrape.ly. No se
puede asumir que todos los Actors reciben los mismos campos.

### 5. Probar

1. Abre `https://TU-SITIO/admin.html`.
2. Inicia sesión con el administrador existente.
3. Pulsa **Abrir investigador de productos**.
4. Escribe una búsqueda corta y ejecuta una prueba de pocos resultados.

## API Scrape.ly

La integración usa la API REST oficial:
- `POST /v2/actors/{actorId}/runs`
- `GET /v2/actor-runs/{runId}?waitForFinish=20`
- `GET /v2/actor-runs/{runId}/dataset/items`

Autenticación Bearer. Los resultados se importan a `product_candidates`.

## Límites conocidos de esta primera versión

- Requiere un Actor válido de Scrape.ly y su input schema.
- Los campos de precio, imagen, rating y reseñas dependen de lo que devuelva el Actor.
- La puntuación es un filtro heurístico preliminar, no una predicción de ventas.
- No publica automáticamente en el catálogo público.
- No compra productos ni crea pedidos.
- No se activa una tarea programada en esta versión.
- La importación no debe considerarse evidencia de demanda chilena si el Actor no
  devuelve datos del mercado de Chile.

## Seguridad

- No subas tokens, `service_role`, contraseñas ni secretos a GitHub.
- La clave publishable existente en `js/supabase.js` está diseñada para el cliente.
- El backend comprueba que el usuario autenticado exista en `public.admin_users`.
