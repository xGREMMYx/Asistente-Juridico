# LEX Chile · Panel jurídico

Panel de trabajo para abogados chilenos, instalable como app (PWA) y responsivo. La portada es un **chat con IA que cita documentos oficiales**. Reconstruye el prototipo [LEX Chile IA](https://lex-chile-ia.pages.dev/) con Next.js y Tailwind, y agrega un **dashboard con estadísticas y calendario**.

La app tiene dos modos:

- **Demo** (sin cuenta): todo se guarda solo en el navegador (`localStorage`) y se cargan causas ficticias de ejemplo. No ingreses información real.
- **Cuenta** (requiere Supabase): las causas se guardan en el servidor **cifradas** (AES-256-GCM, una clave por usuario), se sincronizan entre dispositivos y siguen disponibles sin conexión. El chat y el análisis con IA quedan reservados a cuentas, con una cuota mensual compartida. Las conversaciones se guardan cifradas y no se copian al dispositivo.

Sin las variables de Supabase, la app funciona solo en modo demo, igual que el prototipo original.

## Módulos

| Módulo | Qué hace |
|---|---|
| **Chat** (`/`) | Consultas jurídicas con Claude o Gemini. Bajo cada respuesta muestra los documentos citados con página, fecha y PDF, con filtro por tipo y orden. Historial con búsqueda, renombrar y borrar |
| **Dashboard** (`/dashboard`) | Calendario de plazos y audiencias, causas activas, plazos en 7 días, audiencias en 14 días, actividad del mes, próximos vencimientos, causas por materia y estado, actividad semanal |
| **Causas** (`/causas`) | Expedientes con búsqueda, filtros, plazos (marcar cumplidos) y audiencias |
| **Analizador** (`/analizar`) | Análisis con **Claude** (o Gemini) que cita solo artículos de una lista oficial; si no hay IA disponible, muestra la pauta local |
| **Redactor** (`/redactar`) | Plantilla editable de escritos; copiar, descargar TXT o imprimir/PDF |
| **Legislación**, **Asistente procesal**, **Jurisprudencia** | Enlaces oficiales a BCN/PJUD y rutas procesales orientativas |
| **Cuenta** (`/ingresar`, `/registro`, `/cuenta`) | Acceso con contraseña o enlace por correo, uso de IA del mes, cambio de contraseña, exportación de datos (JSON) y eliminación de la cuenta |
| **Legal** (`/terminos`, `/privacidad`) | **Borradores** que debe revisar un abogado antes de publicar |

Los análisis y escritos se guardan y se pueden reabrir desde el dashboard o desde la causa (en el dispositivo se conservan los 50 más recientes).

## Requisitos

- Node.js 20 o superior (probado con Node 24)
- npm

## Uso local

```bash
npm install
npm run dev        # http://localhost:3000 (el service worker está desactivado en desarrollo)
```

Para probar la PWA (instalación y modo sin conexión) usa el build de producción:

```bash
npm run build
npm start          # http://localhost:3000
```

### Variables de entorno

Copia `.env.example` a `.env.local`:

| Variable | Obligatoria | Descripción |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Para cuentas | URL del proyecto Supabase. Ver [supabase/README.md](supabase/README.md). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Para cuentas | Clave pública (*publishable*) de Supabase. |
| `SUPABASE_SECRET_KEY` | Recomendada | Solo servidor. Permite eliminar cuentas, devolver la cuota si la IA falla y ejecutar los scripts de cifrado. |
| `CIFRADO_CLAVE_MAESTRA` | Para cuentas | Clave maestra (32 bytes en base64, `npm run cifrado:generar-clave`). Sin ella la API no guarda datos. **Respáldala fuera del servidor.** Ver [docs/cifrado.md](docs/cifrado.md). |
| `CIFRADO_PROVEEDOR` | No | `local` (por defecto) u `openbao`. Con `openbao` se usan `OPENBAO_ADDR`, `OPENBAO_TOKEN`, `OPENBAO_TRANSIT_CLAVE` y `OPENBAO_TRANSIT_MOUNT`. |
| `CIFRADO_CLAVES_ANTERIORES` | No | Solo durante una rotación de la clave maestra local. |
| `IA_PROVEEDOR` | No | `claude` (por defecto) o `gemini`; vale para el chat y el analizador. Al cambiarla hay que volver a desplegar. |
| `ANTHROPIC_API_KEY` | Para IA con Claude | Clave de la [API de Claude](https://platform.claude.com/). Sin ella el chat no responde y el analizador usa la pauta local. |
| `ANTHROPIC_MODEL` | No | Por defecto `claude-opus-5-5`. `claude-sonnet-5-5` cuesta la mitad. |
| `IA_CUOTA_MENSUAL` | No | Usos de IA (preguntas del chat y análisis) por usuario y mes. Por defecto 100. |
| `GEMINI_API_KEY` | Solo con `IA_PROVEEDOR=gemini` | Clave de [Google AI Studio](https://aistudio.google.com/). **Solo para pruebas con casos inventados:** en el nivel gratuito Google puede usar y revisar lo enviado. La app muestra un aviso. |
| `GEMINI_MODEL` | No | Por defecto `gemini-3.8-flash`. Cada pregunta del chat usa normalmente hasta 3 solicitudes del cupo diario (4 si Gemini responde vacío); `gemini-3.5-flash-lite` suele tener un cupo mayor. |

### Biblioteca de documentos

El chat solo cita documentos cargados en la biblioteca, y sin ella responde sin referencias. Se cargan con `npm run documentos:cargar`: ver [docs/biblioteca.md](docs/biblioteca.md).

### Cómo funciona la sincronización

- Cada cambio se aplica al instante en el dispositivo y queda en una cola (`pendientes`), que también se guarda localmente.
- La cola se envía a `/api/datos` poco después del cambio, al recuperar la conexión y al volver a la app. Esa ruta cifra los campos sensibles y los guarda en Supabase. Después se descarga (descifrado) el estado del servidor.
- Si dos dispositivos editan la misma causa, gana la última escritura.
- Al cerrar sesión se borra la copia local de la cuenta. Si quedan cambios sin enviar, la app pide confirmación.

## Pruebas

```bash
npm test           # Vitest: lógica (fechas, estadísticas, store, sincronización, API, IA)
npm run e2e        # Playwright: construye la app y prueba los flujos en modo demo (incluye modo sin conexión)
npm run lint
```

La primera vez, instala el navegador de Playwright: `npx playwright install chromium`.

## Publicar en Vercel

1. Configura Supabase siguiendo [supabase/README.md](supabase/README.md) y genera la clave de cifrado ([docs/cifrado.md](docs/cifrado.md)).
2. Sube el repositorio a GitHub.
3. En [vercel.com/new](https://vercel.com/new), importa el repositorio. Vercel detecta Next.js solo; no cambies los comandos.
4. En **Environment Variables** agrega las variables de la tabla anterior.
5. Pulsa **Deploy**. La PWA requiere HTTPS, que Vercel entrega por defecto.
6. En Supabase, agrega `https://<tu-dominio>/auth/confirmar` a las *Redirect URLs*.

> **Costo de la IA.** Con Claude Opus 5.5, cada análisis cuesta aproximadamente US$0,05–0,10. Una pregunta del chat puede costar más, porque la IA lee las páginas que encuentra (hasta cuatro rondas de búsqueda). La cuota por defecto es de 100 usos al mes por usuario: solo en análisis serían hasta unos US$10. Mide el costo real del chat en la consola antes de abrirlo a más usuarios. El tope lo aplica la base de datos (`consumir_cuota_ia`) y hay un freno adicional de 5 análisis y 10 preguntas por minuto. Configura además un límite de gasto en la consola de Anthropic.

## Instalar la app

- **Android (Chrome):** abre el sitio y toca **Instalar app** (en el menú «Más») o el aviso de instalación del navegador.
- **iPhone/iPad (Safari):** toca **Compartir → Agregar a inicio**. La app muestra estas instrucciones en el botón «Instalar app».
- **Escritorio (Chrome/Edge):** botón **Instalar app** en la barra lateral o el ícono de instalación de la barra de direcciones.

Sin conexión, los módulos siguen disponibles; los cambios se sincronizan al reconectar el análisis con IA muestra la pauta local y el chat no está disponible.

## Estructura

```
app/                 rutas (estáticas) + api/chat + api/conversaciones + api/documentos + api/analyze + api/cuenta + api/datos + manifest + service worker (sw.ts)
components/          UI por módulo (chat, dashboard, causas, analisis, redactor, consulta, cuenta, legal, pwa, ui)
lib/                 lógica pura y testeada: fechas, estadísticas, store, sincronización, IA
lib/chat/            tipos, citas, historial cifrado y cliente del chat
lib/documentos/      biblioteca de documentos oficiales
lib/supabase/        clientes de Supabase (navegador y servidor)
lib/cifrado/         AES-256-GCM, claves por usuario y proveedores de clave maestra (local, OpenBao)
lib/datos/           filas de Supabase ⇄ tipos de la app, validación y cifrado por campo
lib/sync/            cola de cambios y sincronización con el servidor (vía /api/datos)
lib/data/            contenido legal copiado del prototipo original
supabase/            esquema SQL (tablas, RLS, cuota de IA) y guía de configuración
docs/                diseño, planes y revisión del producto
scripts/             generar-iconos.mjs (PNG de la PWA) cifrado/ (migrar datos existentes, re-envolver claves) y documentos/ (cargar la biblioteca)
```

## Aviso

No constituye asesoría legal: verifica siempre la vigencia y pertinencia de cada norma en las fuentes oficiales.
