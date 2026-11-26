# LEX Chile · Panel jurídico

Prototipo de portafolio: un panel de trabajo para abogados chilenos, instalable como app (PWA) y responsivo. Reconstruye el prototipo [LEX Chile IA](https://lex-chile-ia.pages.dev/) con Next.js y Tailwind, y reemplaza su inicio por un **dashboard con estadísticas**.

> **Datos ficticios.** Todo se guarda solo en el navegador (`localStorage`). La primera vez se cargan causas de ejemplo. No ingreses información real ni confidencial.

## Módulos

| Módulo | Qué hace |
|---|---|
| **Dashboard** (`/`) | Causas activas, plazos en 7 días, audiencias en 14 días, actividad del mes, próximos vencimientos, causas por materia y estado, actividad semanal |
| **Causas** (`/causas`) | Expedientes con búsqueda, filtros, plazos (marcar cumplidos) y audiencias |
| **Analizador** (`/analizar`) | Análisis con **Gemini** que cita solo artículos de una lista oficial; si no hay IA disponible, muestra la pauta local |
| **Redactor** (`/redactar`) | Plantilla editable de escritos; copiar, descargar TXT o imprimir/PDF |
| **Legislación**, **Asistente procesal**, **Jurisprudencia** | Enlaces oficiales a BCN/PJUD y rutas procesales orientativas |

Los análisis y escritos se guardan (últimos 50) y se pueden reabrir desde el dashboard o desde la causa.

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
| `GEMINI_API_KEY` | No | Clave de la API de Gemini ([Google AI Studio](https://aistudio.google.com/apikey)). Sin ella la app funciona igual y usa la pauta local. |
| `GEMINI_MODEL` | No | Modelo a usar. Por defecto `gemini-3.8-flash`. |

## Pruebas

```bash
npm test           # Vitest: lógica (fechas, estadísticas, store, API, prompt)
npm run e2e        # Playwright: construye la app y prueba los flujos (incluye modo sin conexión)
npm run lint
```

La primera vez, instala el navegador de Playwright: `npx playwright install chromium`.

## Publicar en Vercel

1. Sube el repositorio a GitHub.
2. En [vercel.com/new](https://vercel.com/new), importa el repositorio. Vercel detecta Next.js solo; no cambies los comandos.
3. En **Environment Variables** agrega `GEMINI_API_KEY` (y opcionalmente `GEMINI_MODEL`).
4. Pulsa **Deploy**. La PWA requiere HTTPS, que Vercel entrega por defecto.

> ⚠️ **Costo de la IA en la demo pública.** Usa una clave de Gemini del **plan gratuito, sin facturación habilitada** en ese proyecto de Google. Así nadie puede generarte cobros: si se agota la cuota, la app pasa sola a la pauta local con el aviso «Cuota de IA de la demo agotada». El límite de 5 análisis por hora por IP es *best-effort*: en Vercel cada instancia lleva su propia cuenta. Ten en cuenta que en el plan gratuito Google puede usar lo enviado para mejorar sus productos; por eso la demo trabaja solo con datos ficticios.

## Instalar la app

- **Android (Chrome):** abre el sitio y toca **Instalar app** (en el menú «Más») o el aviso de instalación del navegador.
- **iPhone/iPad (Safari):** toca **Compartir → Agregar a inicio**. La app muestra estas instrucciones en el botón «Instalar app».
- **Escritorio (Chrome/Edge):** botón **Instalar app** en la barra lateral o el ícono de instalación de la barra de direcciones.

Sin conexión, los módulos siguen disponibles; el análisis con IA muestra la pauta local.

## Estructura

```
app/                 rutas (todas estáticas) + api/analyze + manifest + service worker (sw.ts)
components/          UI por módulo (dashboard, causas, analisis, redactor, consulta, pwa, ui)
lib/                 lógica pura y testeada: fechas, estadísticas, store, datos de ejemplo, IA
lib/data/            contenido legal copiado del prototipo original
docs/                diseño, plan de implementación y HTML de referencia del original
scripts/             generar-iconos.mjs (PNG de la PWA desde public/icons/icono.svg)
```

## Aviso

Prototipo con fines demostrativos. No constituye asesoría legal: verifica siempre la vigencia y pertinencia de cada norma en las fuentes oficiales.
