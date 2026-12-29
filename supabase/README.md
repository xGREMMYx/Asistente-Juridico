# Supabase · configuración

La app usa Supabase para las cuentas (Auth) y para guardar las causas y la actividad (Postgres con Row Level Security).

## 1. Crear el proyecto

1. En [supabase.com](https://supabase.com) crea un proyecto. Región recomendada: **South America (São Paulo)**, la más cercana a Chile.
2. En **Project Settings → API Keys** copia:
   - la URL del proyecto → `NEXT_PUBLIC_SUPABASE_URL`
   - la *publishable key* → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - la *secret key* → `SUPABASE_SECRET_KEY` (solo en el servidor; nunca la expongas en el navegador)

## 2. Aplicar el esquema

En **SQL Editor**, pega y ejecuta `migrations/0001_esquema.sql`. Crea:

| Objeto | Para qué |
|---|---|
| `causas` | Una fila por causa; plazos y audiencias van en columnas `jsonb` |
| `actividad` | Análisis y escritos guardados |
| `uso_ia` | Contador mensual de análisis con IA por usuario |
| `consumir_cuota_ia(limite)` | Suma 1 al uso del mes si no supera el límite (atómico) |
| `devolver_cuota_ia(uid)` | Devuelve un análisis si la IA falló (solo con la clave secreta) |

Todas las tablas tienen RLS: cada usuario solo ve y modifica sus propias filas.

Después ejecuta `migrations/0002_cifrado.sql` (cifrado de datos de clientes) y, solo si ya había datos guardados, sigue los pasos de [docs/cifrado.md](../docs/cifrado.md#activar-el-cifrado-en-una-instalación-con-datos) antes de `0003_validar_cifrado.sql`. En una instalación nueva, ejecuta 0002 y 0003 seguidas.

| Objeto (0002) | Para qué |
|---|---|
| `claves_usuario` | Clave de datos de cada usuario, guardada solo envuelta por la clave maestra. El usuario puede leerla y crearla una vez; no modificarla ni borrarla |
| Restricciones `*_cifrad*` | Rechazan cualquier escritura en claro en las columnas sensibles (deben empezar por `lx1.`) |

Por último ejecuta `migrations/0004_chat_biblioteca.sql` (chat) **antes** de publicar la versión de la app que lo usa:

| Objeto (0004) | Para qué |
|---|---|
| `documentos`, `documento_paginas` | Biblioteca de documentos oficiales y su texto por página. Solo lectura para las cuentas; se carga con `npm run documentos:cargar` ([docs/biblioteca.md](../docs/biblioteca.md)) |
| `buscar_documentos(...)` | Búsqueda en español que usa el chat |
| Bucket `documentos` | PDF originales (privado; la app entrega enlaces temporales) |
| `conversaciones` | Historial del chat de cada usuario, cifrado |

> Con la CLI de Supabase también puedes usar `supabase link` y `supabase db push`.

## 3. Autenticación

En **Authentication → URL Configuration**:

- **Site URL**: la URL pública de la app (p. ej. `https://tu-app.vercel.app`).
- **Redirect URLs**: agrega `https://tu-app.vercel.app/auth/confirmar` y, para desarrollo, `http://localhost:3000/auth/confirmar`.

En **Authentication → Providers → Email** deja activada la confirmación de correo. Para producción configura un SMTP propio (**Authentication → Emails → SMTP Settings**): el SMTP incluido en Supabase tiene un límite bajo de envíos y es solo para pruebas.

## 4. Comprobar el aislamiento entre usuarios

1. Crea dos cuentas (A y B) en navegadores distintos.
2. Con A, crea una causa.
3. Con B, confirma que no aparece. En **Table Editor → causas** verás la fila con el `user_id` de A, y la carátula y el cliente como texto cifrado (`lx1.…`).
