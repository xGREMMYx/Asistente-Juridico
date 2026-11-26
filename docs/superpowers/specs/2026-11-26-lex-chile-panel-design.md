# Diseño · LEX Chile — Panel jurídico (prototipo PWA)

> Al aprobarse, este diseño se copia a `docs/superpowers/specs/2026-11-26-lex-chile-panel-design.md` en `C:\Users\em781\proyecto` (se hace `git init` porque la carpeta está vacía y no es repo) y se commitea. Luego se invoca `superpowers:writing-plans`.

## Contexto e intención

Reconstruir el prototipo https://lex-chile-ia.pages.dev/ (una sola página HTML + JS vanilla) como una app **Next.js + Tailwind**, sobria y seria, **responsiva** e **instalable como PWA** en móviles. Se mantienen todos sus módulos, pero la pantalla "Inicio" (hoy una bienvenida con accesos) se reemplaza por un **dashboard con estadísticas relevantes para el abogado**.

**Para qué:** prototipo / pieza de portafolio (decisión del usuario). Debe verse completo y convincente apenas se abre, sin cuentas ni datos reales.

## Metas

- Paridad funcional con los 6 módulos del original (detalle abajo).
- Dashboard útil desde el primer segundo gracias a datos de ejemplo ficticios.
- PWA instalable (Android/desktop vía prompt, iOS con instrucciones), usable offline salvo la IA.
- Responsivo desde 360 px hasta escritorio.
- "Analizar con IA" **real** con respaldo local (decisión del usuario).

## No-metas

- Cuentas de usuario, multiusuario, sincronización o backend de datos.
- Índice propio de jurisprudencia (se mantiene como enlaces oficiales, igual que el original).
- Modo oscuro, i18n (solo español de Chile).

## Anti-metas (sería un fracaso aunque "funcione")

- Diseño recargado, colorido o "startup": debe transmitir seriedad (sin gradientes llamativos, sin emojis como íconos, sin animaciones gratuitas).
- Que la IA invente artículos o sentencias presentándolos como verificados.
- Que la demo se rompa o se vea vacía si no hay clave de IA configurada.
- Que alguien pueda vaciar la cuenta de la API desde la demo pública.

## Restricciones

- Next.js (App Router, TypeScript) + Tailwind CSS. Deploy en Vercel.
- Datos solo en el navegador (`localStorage`); avisos visibles de "no ingresar datos reales/confidenciales" (como el original).
- Contenido legal de referencia (leyes, pautas por materia, artículos con enlaces BCN/DT) se toma **tal cual** del original (`modules`, `laws`, `guidance`, `legalArticles`, `foodCase`) y se mueve a `lib/data/*.ts`.

## Enfoques considerados

| Enfoque | Trade-off | Decisión |
|---|---|---|
| **A. Next.js + localStorage + Serwist + 1 route handler `/api/analyze`, Vercel** | Lo más simple, un deploy; localStorage limitado a pocos MB (suficiente para demo) | **Elegido por el usuario** |
| B. Igual pero IndexedDB (Dexie) | Más capacidad, más código sin beneficio real en un prototipo | Descartado |
| C. Next estático + función Cloudflare aparte | Mantiene hosting original; dos piezas, riesgo de errores de despliegue (el original muestra HTTP 405 si Functions no se activa) | Descartado |
| Backend con BD (Supabase, etc.) | Configuración extra sin valor para datos ficticios | Descartado de entrada |

IA: **real + respaldo** (elegido) vs. simulada vs. sin IA. Proveedor: **Gemini** (elegido por el usuario; el original usaba OpenAI).

## Pasos tras aprobar
1. `git init` en `C:\Users\em781\proyecto`, copiar este diseño a `docs/superpowers/specs/2026-11-26-lex-chile-panel-design.md` y commitearlo.
2. Invocar `superpowers:writing-plans` para el plan de implementación por tareas.

## Diseño

### Stack (decisiones mías, corregibles)
- Next.js (última estable) App Router + TypeScript, Tailwind v4, fuente Inter vía `next/font`.
- Estado: **Zustand** con middleware `persist` (clave `lex:v1`, con `version` para migraciones). Componentes de datos son client components; evitar errores de hidratación (render tras montaje / `useHasHydrated`).
- Gráficos: **Recharts** solo donde aporta (actividad semanal); el resto con barras/listas simples en Tailwind.
- Íconos: `lucide-react` (líneas finas, sobrios).
- PWA: **Serwist** (`@serwist/next`) + `app/manifest.ts`.
- IA: **API de Gemini** (decisión del usuario) con el SDK oficial `@google/genai`. Modelo configurable por `GEMINI_MODEL` con un modelo Gemini Flash vigente por defecto (el builder verifica el nombre actual en la documentación de Google al implementar). Clave en `GEMINI_API_KEY`.
- Tests: Vitest para la lógica pura (`lib/`), Playwright para 3–4 flujos de humo.

### Estilo visual
Se conserva la paleta del original: azul marino `#17263e` (sidebar, botones primarios), fondo `#f3f6fa`, tarjetas blancas con borde `#e0e6ef`, texto secundario `#607188`, aviso ámbar `#fff6e5/#c28c27`. Radios moderados (8–12 px), sombras mínimas, mucho espacio en blanco, tipografía Inter con jerarquía clara. Tokens en el tema de Tailwind.

### Navegación y layout
- **Escritorio (≥1024 px):** sidebar fija a la izquierda (logo "⚖ LEX Chile", subtítulo, 7 ítems, botón "Instalar app" y menú "Datos de ejemplo" al pie). Encabezado de página con título + subtítulo.
- **Móvil/tablet:** barra inferior con 4 accesos (Dashboard, Causas, Analizar, Redactar) + "Más" que abre una hoja con el resto (Legislación, Procesal, Jurisprudencia, Instalar, Datos). *(Mi decisión: más "app" que el scroll horizontal del original.)* Respeta `safe-area-inset`.

```
Escritorio                                   Móvil
┌──────────┬──────────────────────────────┐  ┌────────────────────┐
│ ⚖ LEX    │ Dashboard            [hoy]   │  │ Dashboard          │
│ Dashboard│ ┌────┐┌────┐┌────┐┌────┐     │  │ ┌──────┐┌──────┐   │
│ Causas   │ │ 12 ││ 3  ││ 4  ││ 9  │     │  │ │ 12   ││ 3    │   │
│ Analizar │ └────┘└────┘└────┘└────┘     │  │ └──────┘└──────┘   │
│ Redactar │ Próximos vencimientos │ Por  │  │ Próximos venc.     │
│ Legisl.  │ ...                   │materia│ │ ...                │
│ Procesal │ Actividad semanal     │Recien.│ ├────────────────────┤
│ Jurispr. │                              │  │ ▣  ▤  ◈  ✎  ⋯     │
└──────────┴──────────────────────────────┘  └────────────────────┘
```

### Rutas
`/` Dashboard · `/causas` · `/causas/[id]` · `/analizar` · `/redactar` · `/legislacion` · `/procedimientos` · `/jurisprudencia` · `/offline` (fallback PWA) · `POST /api/analyze`.

### Modelo de datos (`lib/types.ts`)
```ts
type Materia = 'Familia' | 'Laboral' | 'Civil' | 'Penal';
type EstadoCausa = 'activa' | 'en_espera' | 'terminada';
interface Plazo { id: string; descripcion: string; vence: string /*ISO date*/; cumplido: boolean }
interface Audiencia { id: string; tipo: string; fecha: string /*ISO datetime*/; tribunal?: string }
interface Causa {
  id: string; caratula: string; rol?: string; materia: Materia; tribunal: string;
  estado: EstadoCausa; cliente: string; fechaIngreso: string; notas?: string;
  plazos: Plazo[]; audiencias: Audiencia[];
}
interface Actividad { id: string; tipo: 'analisis' | 'escrito'; materia: Materia; titulo: string; fecha: string; causaId?: string; modo?: 'ia' | 'local'; contenido: string /* texto del informe o borrador */ }
```
Store: `causas`, `actividad`, `ejemploIntacto` + acciones CRUD, `restaurarEjemplo()`, `borrarTodo()`.

**Informes y escritos guardados (mi decisión):** cada análisis y borrador guarda su texto en `Actividad.contenido` y se puede reabrir (vista de solo lectura con Copiar/Imprimir) desde "Actividad reciente" del dashboard y desde el detalle de la causa asociada. Se conservan los últimos 50 para no agotar localStorage.

**Datos de ejemplo** (`lib/seed.ts`): ~10–12 causas ficticias repartidas en las 4 materias y 3 estados, con plazos y audiencias **generados relativos a la fecha actual** (p. ej. "hoy+2 días") para que el dashboard siempre muestre vencimientos próximos, y ~15 actividades en las últimas 8 semanas. Se cargan si el store está vacío. Nombres claramente ficticios y marcados "Ejemplo". **Fechas siempre vigentes (mi decisión):** mientras el usuario no haya modificado los datos de ejemplo (flag `ejemploIntacto` en el store), en cada carga se regeneran relativos a hoy, así quien vuelva semanas después sigue viendo vencimientos próximos; al primer cambio del usuario el flag pasa a `false` y sus datos se respetan.

**Materias:** el original usa exactamente 4 claves (`Familia`, `Laboral`, `Civil`, `Penal`) en `subjects`, `guidance` y `legalArticles` — verificado en el código fuente — por lo que el enum es fijo.

### Dashboard (`/`)
Cálculos en funciones puras `lib/stats.ts` (testeadas):
1. **Tarjetas KPI:** Causas activas · Plazos que vencen en 7 días (resalte si alguno ≤ 2 días o vencido) · Audiencias en los próximos 14 días · Análisis + escritos este mes.
2. **Próximos vencimientos:** lista unificada de plazos no cumplidos y audiencias, ordenada por fecha, con carátula, materia, días restantes; clic → detalle de causa. Vencidos arriba en rojo sobrio.
3. **Causas por materia** (barras horizontales simples) y **por estado**.
4. **Actividad últimas 8 semanas** (Recharts, barras apiladas análisis/escritos).
5. **Actividad reciente** (últimos 5) y accesos rápidos "Nueva causa" / "Analizar caso".
Estado vacío (si el usuario borró todo): mensaje + botón "Cargar datos de ejemplo".

### Módulos (paridad con el original + mejoras baratas)
- **Causas** (`/causas`): aviso de localStorage; lista con búsqueda por carátula/rol/cliente y filtros materia/estado; crear/editar en formulario (validación simple); eliminar con confirmación. **Detalle** `/causas/[id]`: datos, plazos (agregar, marcar cumplido, eliminar), audiencias (agregar/eliminar), notas, acciones "Analizar esta causa" y "Redactar escrito" que precargan materia/tribunal.
- **Analizador** (`/analizar`): materia + relato (mín. 15 caracteres, máx. ~4000), causa opcional asociada. Botón primario "Analizar con IA y citar artículos" y secundario "Usar pauta local". Pauta local = misma lógica del original (`guidance`, checklist de documentos, prueba, `foodCase` para alimentos, `legalArticles`, preguntas pendientes). Acciones Imprimir/Copiar. Cada análisis registra una `Actividad`.
- **Redactor** (`/redactar`): tipo de escrito, tribunal, materia y petición, causa opcional (prefill). Genera la misma plantilla del original en textarea editable; Copiar, Descargar TXT, Imprimir/PDF (hoja de estilo de impresión). Registra `Actividad`.
- **Legislación** (`/legislacion`): las 8 normas del original con buscador; aviso de verificar vigencia; enlaces externos.
- **Asistente procesal** (`/procedimientos`): selector de materia → pasos de `guidance` + aviso.
- **Jurisprudencia** (`/jurisprudencia`): enlaces PJUD y BCN + nota "próxima etapa", igual que el original.
- **Datos de ejemplo** (menú): "Restaurar datos de ejemplo" y "Borrar todos los datos", con confirmación.

### IA (`app/api/analyze/route.ts`, runtime Node)
- Entrada `{ materia, hechos }` validada (zod): materia del enum, hechos 15–4000 caracteres.
- Sin `GEMINI_API_KEY` → `503 { error, fallback: true }`. El cliente muestra la **pauta local** con un aviso discreto "IA no configurada en esta demo; se muestra la pauta local".
- Con clave: system prompt en español que limita al derecho chileno, exige estructura (calificación preliminar, ruta procesal, documentos, prueba, plazos a verificar, preguntas pendientes), y **solo permite citar artículos de la lista `legalArticles` de la materia** (se le entregan con sus URLs); cualquier otra norma debe ir marcada "a verificar" sin URL. Respuesta `{ answer, sources }` donde `sources` sale de la lista conocida (no del texto del modelo). `max_tokens` acotado. Sin streaming en v1.
- **Protección de costo (mi decisión):** el deploy público usa una clave de Gemini del **plan gratuito, sin facturación habilitada**, de modo que no puede generar cobros; si se agota la cuota (HTTP 429) la app cae automáticamente a la pauta local con aviso "Cuota de IA de la demo agotada". Además: límite simple por IP en memoria (≈5 análisis/hora, best-effort) y tope de largo de entrada. Sin Upstash. El README advierte no activar facturación en esa clave. Errores del proveedor → mensaje + botón "Mostrar pauta local". Usar `systemInstruction` para el prompt de sistema y `maxOutputTokens` acotado.
- El informe IA se muestra como texto con avisos "Verifica cada artículo… no sustituye la revisión profesional", y fuentes enlazadas.

### PWA
- `app/manifest.ts`: nombre "LEX Chile · Panel jurídico", `short_name` "LEX Chile", `display: standalone`, `theme_color #17263e`, `background_color #f3f6fa`, íconos 192/512 + maskable, `lang: es-CL`.
- Serwist: precache del shell y rutas; `NetworkOnly` para `/api/analyze`; página `/offline` como fallback; en offline, el analizador ofrece directamente la pauta local.
- Botón "Instalar app" usando `beforeinstallprompt`; en iOS Safari, hoja con instrucciones "Compartir → Agregar a inicio". Metadatos `apple-touch-icon`, `appleWebApp`.
- **Ojo:** Serwist requiere build con webpack si la versión de Next usa Turbopack por defecto; el builder debe verificar la configuración vigente de `@serwist/next` (o su variante para Turbopack) al iniciar.

### Estructura de carpetas (orientativa)
```
app/ (layout.tsx, page.tsx, causas/, analizar/, redactar/, legislacion/, procedimientos/, jurisprudencia/, offline/, api/analyze/route.ts, manifest.ts, sw.ts)
components/ (layout/Sidebar, BottomNav, ui/Card, Button, Field, Warn, dashboard/*, causas/*)
lib/ (types.ts, store.ts, seed.ts, stats.ts, analyze-local.ts, draft-template.ts, data/{leyes,guidance,articulos}.ts)
public/icons/
```

## Lo que queda al builder
- Nombres internos de componentes/archivos y si los identificadores van en español o inglés.
- Detalles exactos del system prompt y del formato del informe IA (respetando las reglas de citas de arriba).
- Diseño fino de íconos de la app (puede ser el símbolo ⚖ sobre fondo marino).
- Contenido concreto de los datos ficticios.
- Elegir límite de tasa en memoria vs. Upstash según se comporte en Vercel.

## Verificación
1. `npm run lint`, `npm run build` sin errores; `vitest` verde (stats, seed relativo a fecha, pauta local, plantilla de escrito, validación de `/api/analyze`).
2. Playwright (humo): dashboard muestra KPIs con datos de ejemplo; crear causa con plazo → aparece en "Próximos vencimientos"; analizar sin clave → pauta local con aviso; redactar → descarga TXT.
3. `npm run build && npm start`, abrir en Chrome: DevTools → Application → Manifest instalable y Service Worker activo; Lighthouse PWA/Accesibilidad; probar offline (navegar módulos sin red).
4. Con `GEMINI_API_KEY` en `.env.local`: análisis real devuelve informe y fuentes solo de la lista; 6.º intento en la hora → mensaje de límite; simular 429 del proveedor (mock en test) → pauta local con aviso de cuota.
5. Responsive: 360 px, 768 px, 1280 px en DevTools.
6. **Alcance de la entrega (mi decisión):** el trabajo termina en un build local verificado + `README` con pasos de deploy en Vercel y variables de entorno. El deploy y la prueba de instalación en un Android real los hace el usuario.
