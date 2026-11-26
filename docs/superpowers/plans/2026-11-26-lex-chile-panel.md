# LEX Chile · Panel jurídico — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reconstruir el prototipo LEX Chile IA como PWA Next.js + Tailwind, sobria y responsiva, con un dashboard de estadísticas en lugar del "Inicio", todos los módulos del original y análisis con Gemini con respaldo local.

**Architecture:** App Router con páginas 100 % client-side y estáticas (sin segmentos dinámicos, para que todas se precacheen y funcionen offline). Datos en `localStorage` vía un store Zustand con `persist`; lógica de dominio en funciones puras en `lib/` (testeadas con Vitest). Un único route handler `POST /api/analyze` llama a Gemini; cualquier fallo cae a la pauta local. Serwist genera el service worker.

**Tech Stack:** Next.js (última estable) + TypeScript, Tailwind v4, Zustand, Recharts, lucide-react, zod, `@google/genai`, Serwist (`@serwist/next`), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-26-lex-chile-panel-design.md`

**Fuente del contenido legal:** `docs/reference/lex-chile-original.html` (copia del sitio original). Todo texto legal (leyes, pautas, artículos, ruta de alimentos, plantilla de escrito, avisos) se copia **literalmente** de ahí.

## Global Constraints

- UI 100 % en español de Chile; `<html lang="es-CL">`.
- Paleta: marino `#17263e`, fondo `#f3f6fa`, tarjeta blanca borde `#e0e6ef`, texto secundario `#607188`, hover sidebar `#30435e`, aviso fondo `#fff6e5` borde izq. `#c28c27`. Radios 8–12 px, sombras mínimas, fuente Inter (`next/font`). Sin gradientes, sin emojis como íconos (el "⚖" del logo es la única excepción), sin animaciones decorativas.
- Materias fijas: `'Familia' | 'Laboral' | 'Civil' | 'Penal'`.
- Clave de persistencia `lex:v1`, `version: 1`. Máximo 50 actividades guardadas.
- Rutas (todas estáticas): `/`, `/causas`, `/causas/nueva`, `/causa?id=`, `/actividad?id=`, `/analizar`, `/redactar`, `/legislacion`, `/procedimientos`, `/jurisprudencia`, `/offline`, `POST /api/analyze`. *(Cambio respecto al spec: `/causas/[id]` pasa a `/causa?id=` para que sea precacheable offline.)*
- Relato del analizador: 15–4000 caracteres. Límite IA: 5 análisis/hora por IP (en memoria). Variables: `GEMINI_API_KEY`, `GEMINI_MODEL`.
- Avisos de "no ingresar datos reales o confidenciales" visibles en Causas, Analizador y Redactor (texto del original).
- Nunca `dangerouslySetInnerHTML` con texto del usuario o del modelo.
- Responsivo desde 360 px sin scroll horizontal; breakpoint sidebar ≥1024 px (`lg`).

## Review Focus

1. **Fechas "YYYY-MM-DD" parseadas como UTC** → en Chile (UTC−3/−4) un plazo de mañana sale "hoy" o "vencido". Se espera cálculo por día calendario local. → test en Task 2 (`fechas.test.ts`).
2. **`localStorage` no disponible o lleno** (Safari privado, cuota excedida) → la app debe seguir funcionando en memoria sin pantallazo de error. → test en Task 3.
3. **Estado persistido corrupto o con forma antigua** → se descarta y se cargan los datos de ejemplo en vez de romper. → test en Task 3.
4. **Relato fuera de rango o con HTML** (`<script>`, 4001 caracteres) → 400 en la API, se muestra como texto plano. → test en Task 6.
5. **Abrir `/causa?id=` o `/actividad?id=` inexistente** (tras eliminar la causa o "Borrar todo") → mensaje "no encontrada" con enlace de vuelta, no página en blanco. → test e2e en Tasks 8 y 9.

---

### Task 1: Scaffold, tipos y datos legales

**Files:**
- Create: proyecto Next en la raíz (`package.json`, `app/`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`)
- Create: `lib/types.ts`, `lib/data/leyes.ts`, `lib/data/pautas.ts`, `lib/data/articulos.ts`, `lib/data/alimentos.ts`
- Test: `lib/data/datos.test.ts`

**Interfaces:**
- Produces:
  - `lib/types.ts`: los tipos `Materia`, `EstadoCausa`, `Plazo`, `Audiencia`, `Causa`, `Actividad` exactamente como en el spec, más `MATERIAS: readonly Materia[]` (en ese orden), `ESTADOS: readonly EstadoCausa[]`, `ETIQUETA_ESTADO: Record<EstadoCausa,string>` (`'Activa' | 'En espera' | 'Terminada'`), `type NuevaCausa = Omit<Causa,'id'|'plazos'|'audiencias'>`.
  - `LEYES: { nombre: string; url: string }[]` (las 8 de `laws`).
  - `interface Pauta { accion: string; pasos: string[]; documentos: string[]; prueba: string[]; fuentes: string[] }`, `PAUTAS: Record<Materia, Pauta>` (de `guidance`: action/steps/docs/proof/sources).
  - `interface Articulo { cita: string; descripcion: string; url: string }`, `ARTICULOS: Record<Materia, Articulo[]>` (de `legalArticles`).
  - `RUTA_ALIMENTOS: { pasos: string[]; prueba: { hecho: string; medios: string }[]; aviso: string }` (de `foodCase`).

- [ ] **Step 1:** `npx create-next-app@latest . --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*"` (carpeta ya tiene `docs/` y `.git`; si se niega, crear en temporal y mover). Instalar dev: `vitest`, `@vitejs/plugin-react`, `vite-tsconfig-paths`. Script `"test": "vitest run"`.
- [ ] **Step 2: Test que falla** `lib/data/datos.test.ts`:
  - `Object.keys(PAUTAS)` y `Object.keys(ARTICULOS)` ordenados igualan `[...MATERIAS].sort()`.
  - `LEYES.length === 8`; `LEYES[0].nombre === 'Código Civil'`.
  - Toda URL de `LEYES` y `ARTICULOS` cumple `/^https:\/\//`.
  - `ARTICULOS.Familia.length === 6`, `ARTICULOS.Laboral.length === 3`, `ARTICULOS.Civil.length === 2`, `ARTICULOS.Penal.length === 2`.
  - `PAUTAS.Familia.pasos.length === 5`; `RUTA_ALIMENTOS.pasos.length === 6`; `RUTA_ALIMENTOS.prueba.map(p=>p.hecho)` igual a `['Filiación','Necesidades','Capacidad económica','Aportes']`.
- [ ] **Step 3:** `npm test` → FAIL (módulos inexistentes).
- [ ] **Step 4:** Crear tipos y datos copiando literalmente desde `docs/reference/lex-chile-original.html`.
- [ ] **Step 5:** `npm test` → PASS. `npm run build` → OK.
- [ ] **Step 6:** Commit `feat: scaffold Next.js y datos legales del original`.

### Task 2: Utilidades de fecha, pauta local y plantilla de escrito

**Files:**
- Create: `lib/fechas.ts`, `lib/analisis-local.ts`, `lib/plantilla-escrito.ts`
- Test: `lib/fechas.test.ts`, `lib/analisis-local.test.ts`, `lib/plantilla-escrito.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `aFechaISO(d: Date): string` (YYYY-MM-DD local), `sumarDias(base: Date, n: number): Date`, `parsearFecha(iso: string): Date` (fecha-only → medianoche **local**; datetime → `new Date`), `diasHasta(iso: string, hoy: Date): number` (diferencia en días calendario locales, negativo si vencido), `formatearFecha(iso: string): string` (`Intl` es-CL, p. ej. "27 nov 2026").
  - `interface InformeLocal { materia: Materia; accion: string; pasos: string[]; documentos: string[]; prueba: string[]; rutaAlimentos: typeof RUTA_ALIMENTOS | null; articulos: Articulo[]; fuentes: string[]; preguntas: string[] }`
  - `esCasoAlimentos(materia: Materia, hechos: string): boolean` — `materia==='Familia' && /aliment|manutenci|pensi[oó]n/i`.
  - `analizarLocal(materia: Materia, hechos: string): InformeLocal` — `preguntas` = las 5 "Preguntas pendientes" del original, una por elemento.
  - `informeLocalATexto(i: InformeLocal): string` — texto plano con encabezados "Posible ruta jurídica", "Pasos orientativos", "Documentos a revisar", "Ideas de medios de prueba", (ruta alimentos si aplica), "Artículos legales para revisar" (cita + URL), "Otras normas para consultar", "Preguntas pendientes".
  - `type TipoEscrito = 'Demanda' | 'Contestación' | 'Solicitud' | 'Recurso' | 'Escrito de mero trámite'`, `TIPOS_ESCRITO: readonly TipoEscrito[]`, `generarPlantilla(o: { tipo: TipoEscrito; tribunal: string; peticion: string }): string` — plantilla literal de `draft()` del original.

- [ ] **Step 1: Tests que fallan:**
  - `diasHasta('2026-11-27', new Date(2026,10,26,23,30)) === 1`; `diasHasta('2026-11-26', new Date(2026,10,26,0,5)) === 0`; `diasHasta('2026-11-20', new Date(2026,10,26)) === -6`; `aFechaISO(new Date(2026,0,5)) === '2026-01-05'`; `aFechaISO(sumarDias(new Date(2026,10,30),1)) === '2026-12-01'`.
  - `esCasoAlimentos('Familia','quiere fijar pensión de alimentos') === true`; `esCasoAlimentos('Laboral','pensión') === false`.
  - `analizarLocal('Familia','fijar pensión por primera vez').rutaAlimentos !== null`; `analizarLocal('Civil','deuda impaga de arriendo').rutaAlimentos === null`; `.articulos` igual a `ARTICULOS.Civil`; `.preguntas.length === 5`.
  - `informeLocalATexto(analizarLocal('Penal', 'x'.repeat(20)))` contiene `'Código Procesal Penal, art. 173'` y `'https://www.bcn.cl/leychile/navegar?idNorma=176595'`.
  - `generarPlantilla({tipo:'Demanda',tribunal:'',peticion:''})` empieza con `'EN LO PRINCIPAL: DEMANDA'` y contiene `'S.J.L. [TRIBUNAL COMPETENTE]'` y `'[Indicar peticiones concretas]'`; con `tribunal:'Juzgado de Familia de Talca'` contiene `'S.J.L. Juzgado de Familia de Talca'`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar los tres módulos.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: utilidades de fecha, pauta local y plantilla de escrito`.

### Task 3: Datos de ejemplo y store persistente

**Files:**
- Create: `lib/ejemplo.ts`, `lib/store.ts`, `lib/almacenamiento-seguro.ts`
- Test: `lib/ejemplo.test.ts`, `lib/store.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `crearEjemplo(hoy: Date): { causas: Causa[]; actividad: Actividad[] }` — determinista dado `hoy`; ids con prefijo `ej-`; cada `caratula` termina en `' (Ejemplo)'`.
  - `almacenamientoSeguro(base?: Storage): StateStorage` — envuelve get/set/remove en try/catch; si falla, usa un `Map` en memoria.
  - `crearLexStore(storage: StateStorage)` (zustand/vanilla + `persist`, nombre `lex:v1`, `version: 1`, `merge`/`migrate` que descarta estados sin `causas` array) y `useLexStore` (hook React ligado a `crearLexStore(almacenamientoSeguro())`).
  - Estado: `causas: Causa[]; actividad: Actividad[]; ejemploIntacto: boolean; inicializado: boolean`.
  - Acciones: `prepararAlCargar(hoy: Date): void`, `crearCausa(d: NuevaCausa): string`, `actualizarCausa(id: string, c: Partial<NuevaCausa>): void`, `eliminarCausa(id: string): void`, `agregarPlazo(causaId: string, p: { descripcion: string; vence: string }): void`, `alternarPlazo(causaId: string, plazoId: string): void`, `eliminarPlazo(causaId: string, plazoId: string): void`, `agregarAudiencia(causaId: string, a: Omit<Audiencia,'id'>): void`, `eliminarAudiencia(causaId: string, audienciaId: string): void`, `registrarActividad(a: Omit<Actividad,'id'|'fecha'>): string` (fecha = ahora ISO), `restaurarEjemplo(hoy: Date): void`, `borrarTodo(): void`.
  - Reglas: `prepararAlCargar` → si `!inicializado` carga ejemplo (`inicializado=true`, `ejemploIntacto=true`); si `ejemploIntacto` regenera ejemplo con `hoy`; si no, no toca nada. Toda otra acción de escritura (excepto `restaurarEjemplo`) pone `ejemploIntacto=false`. `borrarTodo` deja listas vacías, `inicializado=true`, `ejemploIntacto=false`. `registrarActividad` agrega al inicio y recorta a 50. Ids con `crypto.randomUUID()`.
  - `useHidratado(): boolean` en `lib/use-hidratado.ts` (true tras `persist.onFinishHydration`/montaje).

- [ ] **Step 1: Tests que fallan** (`hoy = new Date(2026,10,26)`):
  - `ejemplo.test.ts`: 10–12 causas; las 4 materias y los 3 estados presentes; ≥1 plazo no cumplido con `diasHasta<0`; ≥2 plazos no cumplidos con `diasHasta` en [0,7]; ≥2 audiencias con días en [0,14]; 12–18 actividades, todas con días en [-56,0] y ≥1 con fecha de hoy; `crearEjemplo(hoy)` dos veces → `toEqual`.
  - `store.test.ts` con `almacenamientoSeguro(new MemoriaStorage())` (`MemoriaStorage` = helper de test en `lib/test/memoria-storage.ts` que implementa `Storage` sobre un `Map`):
    - `prepararAlCargar(hoy)` en store vacío → `causas.length>0`, `ejemploIntacto===true`.
    - Repetir `prepararAlCargar(sumarDias(hoy,21))` → plazos regenerados relativos a la nueva fecha (≥2 en [0,7] respecto de hoy+21).
    - `crearCausa(...)` → `ejemploIntacto===false`; luego `prepararAlCargar(sumarDias(hoy,21))` conserva la causa creada.
    - `borrarTodo()` + `prepararAlCargar(hoy)` → `causas.length===0`.
    - 55 `registrarActividad` → `actividad.length===50` y la más reciente en índice 0.
    - **(Review Focus 2)** storage cuyo `setItem` lanza `QuotaExceededError` → `crearCausa` no lanza y el estado en memoria la contiene.
    - **(Review Focus 3)** storage con `lex:v1` = `'{no es json'` o `{"state":{"causas":"x"},"version":1}` → tras `prepararAlCargar(hoy)` hay causas de ejemplo.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** `npm i zustand`; implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: store persistente con datos de ejemplo siempre vigentes`.

### Task 4: Estadísticas del dashboard

**Files:**
- Create: `lib/estadisticas.ts`
- Test: `lib/estadisticas.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - `kpis(causas: Causa[], actividad: Actividad[], hoy: Date): { causasActivas: number; plazos7d: number; plazoUrgente: boolean; audiencias14d: number; actividadMes: number }`
  - `interface Evento { tipo: 'plazo' | 'audiencia'; id: string; causaId: string; caratula: string; materia: Materia; descripcion: string; fecha: string; dias: number; vencido: boolean }`
  - `proximosEventos(causas: Causa[], hoy: Date, limite = 8): Evento[]`
  - `porMateria(causas: Causa[]): { materia: Materia; total: number }[]` (siempre 4, orden `MATERIAS`, excluye terminadas)
  - `porEstado(causas: Causa[]): { estado: EstadoCausa; total: number }[]` (siempre 3)
  - `actividadSemanal(actividad: Actividad[], hoy: Date): { inicio: string; etiqueta: string; analisis: number; escritos: number }[]` (8 semanas lunes–domingo, la más antigua primero, la última contiene `hoy`; `etiqueta` = "dd/mm" del lunes)
- Reglas: causas `terminada` se excluyen de plazos/audiencias/eventos. `plazos7d` = plazos no cumplidos con días en [0,7]. `plazoUrgente` = existe plazo no cumplido con días ≤ 2 (incluye vencidos). `audiencias14d` = días en [0,14]. `actividadMes` = mismo mes y año que `hoy`. `proximosEventos`: plazos no cumplidos (incluidos vencidos) + audiencias con días ≥ 0; vencidos primero, luego fecha ascendente.

- [ ] **Step 1: Tests que fallan** con causas construidas a mano (`hoy = new Date(2026,10,26)`, jueves):
  - Plazo a +3 días cuenta en `plazos7d`; a +8 no; cumplido no; de causa terminada no.
  - Plazo a +2 → `plazoUrgente===true`; solo plazos a +5 → `false`; plazo vencido −1 → `true`.
  - Audiencia `'2026-12-10T09:00'` (+14) cuenta; `'2026-12-11T09:00'` no.
  - Actividad del 2026-11-01 cuenta en `actividadMes`; la del 2026-10-31 no.
  - `proximosEventos`: vencido −2 aparece antes que audiencia +1; plazo +1 antes que plazo +4; respeta `limite`.
  - `porMateria([])` → 4 entradas en 0; `porEstado` → 3 entradas.
  - `actividadSemanal(..., hoy)` → length 8, `at(-1).inicio === '2026-11-23'`, `[0].inicio === '2026-10-05'`; actividad 'escrito' del 2026-11-24 suma `escritos` en la última.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: cálculos de estadísticas del dashboard`.

### Task 5: Shell de la app — layout, navegación, componentes base

**Files:**
- Create: `app/layout.tsx`, `app/globals.css` (tokens `@theme`, `@media print`), `components/ui/{Tarjeta,Boton,Campo,Aviso,EncabezadoPagina,Dialogo}.tsx`, `components/layout/{Sidebar,BarraInferior,HojaMas,MenuDatos,InicializadorDatos}.tsx`, `lib/navegacion.ts`, páginas placeholder para cada ruta de Global Constraints
- Create: `playwright.config.ts`, `e2e/navegacion.spec.ts`

**Interfaces:**
- Consumes: `useLexStore`, `useHidratado` (Task 3).
- Produces:
  - `NAVEGACION: { href: string; etiqueta: string; icono: LucideIcon; principal: boolean }[]` — orden y etiquetas: Dashboard `/`, Causas `/causas`, Analizador `/analizar`, Redactor `/redactar`, Legislación `/legislacion`, Asistente procesal `/procedimientos`, Jurisprudencia `/jurisprudencia`. `principal=true` en los 4 primeros (barra inferior).
  - `<EncabezadoPagina titulo subtitulo acciones? />`, `<Tarjeta>`, `<Boton variante="primario"|"secundario"|"peligro">`, `<Campo etiqueta>` (envuelve input/select/textarea con `<label>`), `<Aviso>` (estilo ámbar), `<Dialogo abierto onCerrar titulo>` (para confirmaciones y hoja "Más").
  - `<InicializadorDatos/>` llama `prepararAlCargar(new Date())` una vez tras hidratar.
  - `<MenuDatos/>`: "Restaurar datos de ejemplo" y "Borrar todos los datos", ambos con `Dialogo` de confirmación.
  - Clase utilitaria `no-imprimir` oculta en `@media print`; la navegación la lleva.
  - Sidebar marca el ítem activo con `aria-current="page"`. Logo "⚖ LEX Chile", subtítulo "Panel jurídico · Prototipo".
  - Hueco reservado en Sidebar y `HojaMas` para `<InstalarApp/>` (Task 11).

- [ ] **Step 1:** `npm i lucide-react`; `npm i -D @playwright/test && npx playwright install chromium`. Config: `webServer: { command: 'npm run build && npm run start', port: 3000, reuseExistingServer: !process.env.CI }`, sin `GEMINI_API_KEY`. Script `"e2e": "playwright test"`.
- [ ] **Step 2: Test e2e que falla** `navegacion.spec.ts`:
  - Viewport 1280×800: sidebar muestra los 7 enlaces de `NAVEGACION`; clic en "Legislación" → URL `/legislacion` y ese enlace con `aria-current="page"`.
  - Viewport 360×740: barra inferior visible con 4 enlaces + "Más"; "Más" abre diálogo con "Legislación", "Asistente procesal", "Jurisprudencia", "Restaurar datos de ejemplo".
  - En 360 px, para cada ruta: `document.documentElement.scrollWidth <= window.innerWidth`.
- [ ] **Step 3:** `npm run e2e` → FAIL.
- [ ] **Step 4:** Implementar layout y componentes. El contenido principal lleva `padding-bottom` que deja libre la barra inferior + `env(safe-area-inset-bottom)`.
- [ ] **Step 5:** `npm run e2e` → PASS; `npm run lint` limpio.
- [ ] **Step 6:** Commit `feat: shell responsivo con sidebar y barra inferior`.

### Task 6: API `/api/analyze` con Gemini

**Files:**
- Create: `lib/ia/esquema.ts`, `lib/ia/prompt.ts`, `lib/ia/limitador.ts`, `lib/ia/gemini.ts`, `lib/ia/tipos.ts`, `app/api/analyze/route.ts`, `.env.example`
- Test: `lib/ia/limitador.test.ts`, `lib/ia/prompt.test.ts`, `app/api/analyze/route.test.ts`

**Interfaces:**
- Consumes: `ARTICULOS`, `MATERIAS`.
- Produces:
  - `SolicitudAnalisis` (zod): `{ materia: z.enum(MATERIAS), hechos: z.string().trim().min(15).max(4000) }`.
  - `type MotivoFallback = 'sin_clave' | 'cuota' | 'limite' | 'proveedor' | 'red' | 'invalido'`.
  - `type RespuestaAnalisis = { answer: string; sources: { title: string; url: string }[] } | { error: string; fallback: true; motivo: MotivoFallback }`.
  - `construirPrompt(materia: Materia, hechos: string): { systemInstruction: string; contents: string }` — el system prompt (en español) limita al derecho chileno; pide secciones "Calificación preliminar", "Ruta procesal", "Documentos", "Prueba", "Plazos a verificar", "Preguntas pendientes"; incluye la lista `ARTICULOS[materia]` (cita + URL) y ordena citar solo esos, marcando cualquier otra norma "(a verificar)" sin URL; prohíbe inventar sentencias; texto plano sin Markdown.
  - `crearLimitador(o: { max: number; ventanaMs: number }): (clave: string, ahora?: number) => { ok: boolean; reintentarEnMs: number }`.
  - `class ErrorCuota extends Error`; `generarInforme(p: { systemInstruction: string; contents: string }, o: { apiKey: string; model: string }): Promise<string>` — `new GoogleGenAI({ apiKey }).models.generateContent({ model, contents, config: { systemInstruction, maxOutputTokens: 2048, temperature: 0.2 } })`, devuelve `response.text`; si el error tiene `status === 429` lanza `ErrorCuota`.
  - `POST(req: Request)`, `runtime = 'nodejs'`: orden de chequeo → JSON/zod inválido `400 motivo:'invalido'` → limitador (clave = primer valor de `x-forwarded-for` o `'anon'`, `max:5`, `ventanaMs:3_600_000`) `429 motivo:'limite'` → sin `GEMINI_API_KEY` `503 motivo:'sin_clave'` → `ErrorCuota` `503 motivo:'cuota'` → otro error `502 motivo:'proveedor'` → `200 { answer, sources: ARTICULOS[materia].map(a=>({title:a.cita,url:a.url})) }`.
  - Modelo: `process.env.GEMINI_MODEL ?? <modelo Flash vigente>`; verificar el nombre actual en https://ai.google.dev/gemini-api/docs/models antes de fijar el default.

- [ ] **Step 1: Tests que fallan:**
  - Limitador: 5 llamadas `ok`, la 6.ª `ok:false` con `reintentarEnMs>0`; con `ahora + ventanaMs + 1` vuelve a `ok`; claves distintas son independientes.
  - Prompt: `systemInstruction` contiene `'Ley 19.968, art. 106'` y su URL para Familia y no contiene `'Código Penal'` para Laboral; `contents` incluye los hechos.
  - Route (con `vi.mock("@/lib/ia/gemini")` y `vi.resetModules()` + import dinámico de la ruta en cada test para reiniciar el limitador):
    - **(Review Focus 4)** `hechos` de 4001 caracteres → 400 `motivo:'invalido'`; `materia:'Tributario'` → 400; body no-JSON → 400.
    - Sin `GEMINI_API_KEY` → 503 `motivo:'sin_clave'` y `generarInforme` no se llamó.
    - Con clave y mock que resuelve `'informe'` → 200, `answer==='informe'`, `sources.length === ARTICULOS.Familia.length`.
    - Mock que lanza `ErrorCuota` → 503 `motivo:'cuota'`; mock que lanza `Error` → 502 `motivo:'proveedor'`.
    - 6 peticiones con la misma IP → la 6.ª 429 `motivo:'limite'`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** `npm i zod @google/genai`; implementar. `.env.example` con `GEMINI_API_KEY=` y `GEMINI_MODEL=`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: endpoint de análisis con Gemini y respaldo`.

### Task 7: Dashboard

**Files:**
- Create: `app/page.tsx`, `components/dashboard/{TarjetasKpi,ProximosVencimientos,GraficoMaterias,GraficoEstados,ActividadSemanal,ActividadReciente,EstadoVacio}.tsx`
- Test: `e2e/dashboard.spec.ts`

**Interfaces:**
- Consumes: `useLexStore`, `useHidratado`, funciones de `lib/estadisticas.ts`, `formatearFecha`.
- Produces: enlaces a `/causa?id=<causaId>` y `/actividad?id=<id>` (las páginas se hacen en las Tasks 8 y 9).
- Contenido (spec §Dashboard): encabezado "Dashboard" con la fecha de hoy en formato largo es-CL. 4 KPI con `data-testid` `kpi-activas`, `kpi-plazos`, `kpi-audiencias`, `kpi-actividad`; `kpi-plazos` con borde/acento rojo sobrio (`#b42318`) si `plazoUrgente`. "Próximos vencimientos": cada fila con carátula, materia, descripción y "Vencido hace N días" / "Hoy" / "En N días". Barras de materia y de estado en CSS puro. Actividad semanal con Recharts (`BarChart` apilado, 2 tonos del marino, sin animación `isAnimationActive={false}`). "Actividad reciente" con los últimos 5. Accesos "Nueva causa" (`/causas/nueva`) y "Analizar caso" (`/analizar`). Antes de hidratar, esqueleto gris (sin números falsos). Si no hay causas ni actividad → `EstadoVacio` con botón "Cargar datos de ejemplo" (`restaurarEjemplo(new Date())`).

- [ ] **Step 1: Test e2e que falla:** primera visita → los 4 KPI muestran un número ≥ 1; "Próximos vencimientos" tiene ≥ 3 filas; "Borrar todos los datos" (confirmar) → aparece "Cargar datos de ejemplo"; al pulsarlo vuelven los KPI.
- [ ] **Step 2:** `npm run e2e -- dashboard` → FAIL.
- [ ] **Step 3:** `npm i recharts`; implementar.
- [ ] **Step 4:** `npm run e2e -- dashboard` → PASS.
- [ ] **Step 5:** Commit `feat: dashboard con KPIs, vencimientos y actividad`.

### Task 8: Gestor de causas

**Files:**
- Create: `app/causas/page.tsx`, `app/causas/nueva/page.tsx`, `app/causa/page.tsx` (lee `useSearchParams().get('id')`, envuelto en `<Suspense>`), `components/causas/{FormularioCausa,ListaCausas,SeccionPlazos,SeccionAudiencias}.tsx`
- Test: `e2e/causas.spec.ts`

**Interfaces:**
- Consumes: acciones del store (Task 3), `ETIQUETA_ESTADO`, `diasHasta`, `formatearFecha`.
- Produces: `<FormularioCausa inicial?: NuevaCausa onGuardar(d: NuevaCausa) />` (obligatorios: carátula, tribunal, cliente, fecha de ingreso; materia y estado con select). Botones en el detalle: "Analizar esta causa" → `/analizar?causa=<id>`, "Redactar escrito" → `/redactar?causa=<id>`.
- `/causas`: `Aviso` con el texto de localStorage del original; buscador (carátula, rol, cliente, sin distinguir mayúsculas ni tildes); filtros materia y estado; cada fila enlaza al detalle; botón "Nueva causa". Sin resultados → "No hay causas que coincidan."
- `/causa?id=`: datos + "Editar" (cambia a `FormularioCausa`), "Eliminar" con confirmación → `/causas`; plazos (agregar descripción + fecha, casilla cumplido, eliminar); audiencias (tipo, fecha-hora `datetime-local`, tribunal opcional; eliminar); notas; lista de actividades con ese `causaId` enlazadas a `/actividad?id=`. Id inexistente → "Causa no encontrada" + enlace "Volver a causas".

- [ ] **Step 1: Tests e2e que fallan:**
  - Crear causa "Pérez con Soto" (Laboral) → aparece en `/causas`; filtro materia "Penal" la oculta; buscar "perez" la muestra.
  - En su detalle, agregar plazo "Contestar demanda" con vencimiento hoy+3 → en `/` aparece en "Próximos vencimientos" con "En 3 días".
  - Marcar el plazo como cumplido → desaparece del dashboard.
  - **(Review Focus 5)** `/causa?id=no-existe` → texto "Causa no encontrada"; eliminar una causa y volver atrás a su URL → mismo mensaje.
- [ ] **Step 2:** `npm run e2e -- causas` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run e2e -- causas` → PASS.
- [ ] **Step 5:** Commit `feat: gestor de causas con plazos y audiencias`.

### Task 9: Analizador de casos y visor de actividad

**Files:**
- Create: `lib/ia/cliente.ts`, `app/analizar/page.tsx`, `components/analisis/{InformeLocalVista,InformeIAVista}.tsx`, `app/actividad/page.tsx`
- Test: `lib/ia/cliente.test.ts`, `e2e/analizar.spec.ts`

**Interfaces:**
- Consumes: `analizarLocal`, `informeLocalATexto`, `RespuestaAnalisis`, `MotivoFallback`, `registrarActividad`.
- Produces:
  - `solicitarAnalisis(materia: Materia, hechos: string, f: typeof fetch = fetch): Promise<{ ok: true; answer: string; sources: { title: string; url: string }[] } | { ok: false; motivo: MotivoFallback }>` — si `navigator.onLine === false` devuelve `'red'` sin llamar a `fetch`; error de red o respuesta no-JSON → `'red'`/`'proveedor'`; respuestas con `fallback` → su `motivo`.
  - `MENSAJE_FALLBACK: Record<MotivoFallback, string>` con estos textos exactos: `sin_clave` "IA no configurada en esta demo; se muestra la pauta local.", `cuota` "Cuota de IA de la demo agotada; se muestra la pauta local.", `limite` "Alcanzaste el límite de análisis con IA por hora; se muestra la pauta local.", `red` "Sin conexión; se muestra la pauta local.", `proveedor` "La IA no respondió correctamente; se muestra la pauta local.", `invalido` "Revisa el relato: debe tener entre 15 y 4000 caracteres."
- Página `/analizar` (paridad con `analizar` del original): `Aviso` original; select materia; select "Causa asociada (opcional)"; textarea con contador `n/4000`; botón primario "Analizar con IA y citar artículos", secundario "Usar pauta local". Con `?causa=<id>`, preselecciona la causa y su materia. Validación de 15 caracteres en el cliente (mensaje en línea, no `alert`). Mientras espera: "Consultando legislación y preparando informe…". Éxito IA → `InformeIAVista` (texto con `whitespace-pre-wrap`, avisos del original, fuentes enlazadas). Fallo → `Aviso` con `MENSAJE_FALLBACK[motivo]` + `InformeLocalVista` (checklist de documentos con casillas, ruta de alimentos si aplica, artículos enlazados, etiquetas de otras normas, preguntas). Ambos con "Copiar" (portapapeles, y si falla mensaje "Selecciona y copia el texto manualmente") e "Imprimir". Cada informe mostrado → `registrarActividad({ tipo:'analisis', materia, modo, causaId, titulo: \`Análisis ${materia}: ${hechos.slice(0,40)}…\`, contenido })`.
- `/actividad?id=`: título, fecha, materia, modo, causa enlazada si existe; `contenido` en `<pre class="whitespace-pre-wrap">`; Copiar e Imprimir. Inexistente → "Registro no encontrado" + enlace al Dashboard.

- [ ] **Step 1: Tests que fallan:**
  - `cliente.test.ts`: `navigator.onLine=false` → `{ok:false,motivo:'red'}` y el `fetch` falso no se llamó; fetch que responde 503 `{fallback:true,motivo:'sin_clave'}` → `motivo:'sin_clave'`; fetch que rechaza → `'red'`; 200 con `answer` → `ok:true`.
  - `analizar.spec.ts` (servidor sin clave): materia Familia, relato "Una madre quiere fijar por primera vez una pensión de alimentos" → "Analizar con IA" muestra el texto de `sin_clave` y "Ruta específica orientativa: primera fijación de alimentos"; relato "corto" → mensaje de mínimo 15 sin llamar a la API; tras analizar, el dashboard lista el análisis en "Actividad reciente" y al abrirlo se ve el contenido; **(Review Focus 4)** relato `<script>alert(1)</script> con más texto` se muestra como texto plano (sin diálogo `alert`); **(Review Focus 5)** `/actividad?id=x` → "Registro no encontrado".
- [ ] **Step 2:** `npm test` y `npm run e2e -- analizar` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Ambos → PASS.
- [ ] **Step 5:** Commit `feat: analizador con IA, respaldo local y visor de actividad`.

### Task 10: Redactor y módulos de consulta

**Files:**
- Create: `app/redactar/page.tsx`, `app/legislacion/page.tsx`, `app/procedimientos/page.tsx`, `app/jurisprudencia/page.tsx`
- Test: `e2e/modulos.spec.ts`

**Interfaces:**
- Consumes: `generarPlantilla`, `TIPOS_ESCRITO`, `LEYES`, `PAUTAS`, `registrarActividad`.
- `/redactar`: `Aviso` del original ("Generador de estructura editable…"); tipo, tribunal, materia, "Materia y petición" (textarea), causa opcional (`?causa=` precarga tribunal y materia). "Generar plantilla" → textarea editable "Borrador editable" (mín. 360 px de alto) + "Copiar", "Descargar TXT" (Blob `text/plain;charset=utf-8`, archivo `LEX_Chile_borrador.txt`, descarga el texto **editado**), "Imprimir" (solo se imprime el borrador). Al generar → `registrarActividad({ tipo:'escrito', materia, causaId, titulo: \`${tipo} · ${tribunal || 'Sin tribunal'}\`, contenido })`.
- `/legislacion`: texto "Biblioteca legislativa" + aviso de vigencia del original; buscador sin distinguir mayúsculas ni tildes; enlaces con `target="_blank" rel="noopener noreferrer"` e ícono de enlace externo; sin resultados → "No se encontraron coincidencias."
- `/procedimientos`: select materia → `PAUTAS[m].pasos` como lista numerada + aviso del original.
- `/jurisprudencia`: contenido literal del original (PJUD, BCN, "Próxima etapa…").

- [ ] **Step 1: Tests e2e que fallan:** redactar Demanda con tribunal "Juzgado de Letras de Talca" → el textarea contiene `S.J.L. Juzgado de Letras de Talca`; editar agregando "TEXTO EDITADO" y "Descargar TXT" → descarga `LEX_Chile_borrador.txt` cuyo contenido incluye "TEXTO EDITADO"; legislación filtro "trabajo" → 1 resultado "Código del Trabajo"; "codigo penal" → incluye "Código Penal"; "zzz" → "No se encontraron coincidencias."; procedimientos materia Laboral → 5 pasos, el primero "Identificar relación laboral, fechas y hechos."
- [ ] **Step 2:** `npm run e2e -- modulos` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm run e2e -- modulos` → PASS.
- [ ] **Step 5:** Commit `feat: redactor, legislación, asistente procesal y jurisprudencia`.

### Task 11: PWA — manifest, íconos, service worker, offline e instalación

**Files:**
- Create: `app/manifest.ts`, `app/sw.ts`, `app/offline/page.tsx`, `public/icons/icono.svg`, `scripts/generar-iconos.mjs`, `public/icons/{icon-192.png,icon-512.png,icon-maskable-512.png,apple-touch-icon.png}`, `components/pwa/InstalarApp.tsx`
- Modify: `next.config.ts`, `app/layout.tsx` (metadata `appleWebApp`, `icons`, `viewport.themeColor`), `package.json` (scripts), `components/layout/{Sidebar,HojaMas}.tsx`
- Test: `e2e/pwa.spec.ts`

**Interfaces:**
- Manifest: `name` "LEX Chile · Panel jurídico", `short_name` "LEX Chile", `start_url` "/", `display` "standalone", `theme_color` "#17263e", `background_color` "#f3f6fa", `lang` "es-CL", íconos 192, 512 y 512 `purpose: 'maskable'`.
- Ícono: "⚖" (o una balanza en trazos) blanca sobre marino `#17263e`, con margen seguro para maskable. `scripts/generar-iconos.mjs` usa `sharp` (dev) para producir los PNG desde el SVG; los PNG se commitean.
- `app/sw.ts` (Serwist): `precacheEntries: self.__SW_MANIFEST` + `additionalPrecacheEntries` con todas las rutas estáticas de Global Constraints (excepto la API); `runtimeCaching` = `defaultCache` con regla previa `NetworkOnly` para `/api/`; `fallbacks.entries: [{ url: '/offline', matcher: ({ request }) => request.destination === 'document' }]`; `skipWaiting`, `clientsClaim`. Desactivado en `development`.
- Verificar primero en la documentación vigente de Serwist cómo se integra con la versión instalada de Next (si `next build` usa Turbopack, usar `next build --webpack` en el script `build` o el paquete de Serwist para Turbopack).
- `/offline`: "Sin conexión" + texto "Los módulos ya visitados siguen disponibles. El análisis con IA requiere conexión." + enlace al Dashboard.
- `<InstalarApp/>`: escucha `beforeinstallprompt` → botón "Instalar app" que llama `prompt()`; en iOS Safari sin `display-mode: standalone` → botón que abre `Dialogo` con "Toca Compartir y luego 'Agregar a inicio'"; si ya corre en standalone o no hay soporte → no se muestra nada.

- [ ] **Step 1: Test e2e que falla** `pwa.spec.ts`: `GET /manifest.webmanifest` → JSON con `display:'standalone'` y 3 íconos que responden 200; tras cargar `/` y esperar `navigator.serviceWorker.ready`, `context.setOffline(true)` → navegar a `/legislacion` y `/causas` muestra sus encabezados; `/analizar` offline + "Analizar con IA" → texto de `red`.
- [ ] **Step 2:** `npm run e2e -- pwa` → FAIL.
- [ ] **Step 3:** `npm i @serwist/next && npm i -D serwist sharp`; implementar; `node scripts/generar-iconos.mjs`.
- [ ] **Step 4:** `npm run e2e -- pwa` → PASS. `npm run e2e` completo → PASS.
- [ ] **Step 5:** Commit `feat: PWA instalable con soporte offline`.

### Task 12: README y verificación final

**Files:**
- Create: `README.md`

- [ ] **Step 1:** README en español: qué es (prototipo de portafolio, datos ficticios en el navegador), requisitos, `npm install`, `npm run dev`, `npm test`, `npm run e2e`, variables (`GEMINI_API_KEY`, `GEMINI_MODEL`), deploy en Vercel paso a paso (importar repo, variables, deploy), cómo instalar la app en Android e iOS, y la advertencia: **usar una clave de Gemini del plan gratuito sin facturación habilitada para la demo pública**; el límite por IP es best-effort por instancia.
- [ ] **Step 2:** `npm run lint && npm test && npm run build && npm run e2e` → todo verde (pegar resumen de salida).
- [ ] **Step 3:** Verificación manual con `npm run start`: Lighthouse (Chrome DevTools) en `/` → instalable y accesibilidad ≥ 90; DevTools → Application: manifest sin errores, service worker activo; vistas a 360, 768 y 1280 px sin scroll horizontal. Con `GEMINI_API_KEY` en `.env.local`: un análisis real devuelve informe y las fuentes son solo de `ARTICULOS[materia]`. Anotar resultados en el mensaje de entrega.
- [ ] **Step 4:** Commit `docs: README con instrucciones de deploy y PWA`.
