# Revisión del MVP "LEX Chile · Panel jurídico" y hoja de ruta a SaaS con suscripción

> Revisión hecha el 2026-12-01. Decisiones del usuario: público abogados y estudios; backend Supabase; IA Claude API; la Fase 1 se implementa a continuación (ver README).

## Contexto

El MVP actual (Next.js 16 + Tailwind + Zustand + Serwist + Gemini) nació como **pieza de portafolio**: el spec (`docs/superpowers/specs/2026-11-26-lex-chile-panel-design.md`) define como *no-metas* las cuentas de usuario, el backend y la sincronización, y la app pide expresamente «no ingresar datos reales». El objetivo nuevo es otro: un **producto de pago (mensual/anual)** que cualquier persona use desde la web o instalando una app. Eso cambia la arquitectura de fondo, no solo agrega funciones. Este documento resume qué está bien, qué hay que cambiar sí o sí y en qué orden.

---

## 1. Lo que está bien y conviene conservar

- **Base técnica sana**: TypeScript estricto, lógica pura en `lib/` con tests (Vitest) y E2E (Playwright), validación con zod (`lib/ia/esquema.ts`), store con validación defensiva (`lib/store.ts`: `esDatosValidos`).
- **IA con prudencia jurídica**: `lib/ia/prompt.ts` restringe las citas a una lista oficial (`lib/data/articulos.ts`), marca lo demás «(a verificar)» y trata el relato como datos (mitiga *prompt injection*). Hay respaldo local si la IA falla (`lib/ia/cliente.ts`, `components/analisis/InformeLocalVista.tsx`).
- **PWA ya instalable** y con modo sin conexión (`app/sw.ts`, `app/manifest.ts`, `components/pwa/InstalarApp.tsx`). Es la base para la versión «descargable».
- **UI sobria y responsiva**, con componentes reutilizables en `components/ui/`.

## 2. Bloqueantes para vender suscripciones (cambios obligatorios)

| # | Problema actual | Dónde | Cambio necesario |
|---|---|---|---|
| 1 | Todo vive en `localStorage` del navegador: sin cuentas, sin respaldo, sin multidispositivo; se pierde al borrar el navegador; tope ~5 MB; historial cortado a 50 (`MAX_ACTIVIDAD`) | `lib/store.ts`, `lib/almacenamiento-seguro.ts` | Backend con base de datos y **cuentas de usuario**. El store de Zustand pasa a ser caché local + cola de sincronización. |
| 2 | No hay autenticación ni autorización | — | Login (correo + contraseña, Google, enlace mágico), **2FA**, recuperación de cuenta, aislamiento de datos por usuario/estudio (Row Level Security). |
| 3 | No hay pagos | — | Planes, checkout, webhooks, *entitlements* (qué puede usar cada plan), portal para cancelar/cambiar plan, boleta/factura electrónica (SII). |
| 4 | IA en **plan gratuito de Gemini**: Google puede usar lo enviado para entrenar (lo dice el README) → incompatible con el **secreto profesional** y datos de clientes | `lib/ia/gemini.ts`, README | Proveedor de IA **de pago con cláusulas de no-entrenamiento/retención mínima** (Gemini vía Vertex AI de pago, Claude API, etc.) detrás de una interfaz `lib/ia/proveedor.ts` para poder cambiar de modelo. |
| 5 | Límite de IA por IP en memoria (cada instancia de Vercel cuenta aparte; IPs compartidas en estudios) | `lib/ia/limitador.ts`, `app/api/analyze/route.ts` | Cuotas **por usuario y por plan**, guardadas en BD/Redis (p. ej. Upstash), con contador visible («te quedan 37 análisis este mes»). |
| 6 | Cumplimiento legal inexistente | — | **Ley 21.719 de protección de datos personales (entra en vigor el 1-dic-2026, es decir, hoy)**: base de licitud, derechos ARCO+portabilidad, registro de tratamientos, encargados (proveedor IA/hosting), notificación de brechas. Además Términos y Condiciones, Política de Privacidad, Ley 19.496 del consumidor (cancelación simple, información clara de cobros). |
| 7 | Marca y contenido derivados de otro prototipo («Reconstruye el prototipo LEX Chile IA», `docs/reference/lex-chile-original.html`, `lib/data/*` «copiado del original») | README, `lib/data/` | Confirmar que tienes los derechos sobre ese prototipo/contenido; si no, reescribir el contenido y **cambiar el nombre**. Buscar y registrar la marca en **INAPI** antes de invertir en marketing. |
| 8 | Contenido legal estático con fechas fijas (`idVersion=2026-07-22`) | `lib/data/articulos.ts`, `leyes.ts`, `pautas.ts` | Proceso de actualización: tabla en BD + panel de administración, revisión por un abogado, fecha de «última verificación» visible. |
| 9 | Seguridad de la app | `next.config.ts`, `app/sw.ts` | Cabeceras (CSP, HSTS), no cachear en el service worker respuestas con datos del usuario, **limpiar caché/IndexedDB al cerrar sesión**, auditoría de accesos, cifrado en reposo, respaldos automáticos. |

## 3. Decisión de negocio crítica: ¿para quién es?

«Cualquier persona» tiene dos lecturas con riesgos muy distintos:

- **Abogados y estudios (B2B) — recomendado como foco inicial.** Es lo que el MVP ya es (causas, plazos, escritos, rol, tribunal). Pagan por ahorrar tiempo, el riesgo legal es bajo (el profesional verifica) y el precio por usuario puede ser mayor.
- **Público general (B2C).** Exige otro producto: lenguaje no técnico, orientación en vez de escritos, y cuidado con la **Ley 18.120** (comparecencia en juicio) y el ejercicio ilegal de la profesión. Si se hace, que sea un módulo de *orientación* que derive a abogados (incluso a los usuarios de la propia plataforma, como fuente de ingresos).

Recomendación: lanzar para abogados independientes y estudios pequeños; evaluar B2C después.

## 4. Mejoras de producto (por impacto para un abogado chileno)

**Imprescindibles para que paguen**
1. **Plazos en días hábiles** con feriados chilenos (y regionales/irrenunciables), cálculo según el tipo de plazo (CPC art. 66 vs. días corridos) y aviso de feriado judicial donde corresponda (verificar reglas vigentes). Hoy `lib/fechas.ts` (`diasHasta`) solo cuenta días corridos: es el riesgo más serio para el usuario.
2. **Recordatorios** de plazos y audiencias por correo y notificación push (en iPhone solo funciona con la PWA instalada, iOS 16.4+), además de resumen diario.
3. **Redactor útil de verdad**: hoy `lib/plantilla-escrito.ts` es una sola plantilla genérica. Biblioteca de plantillas por materia/tipo, autocompletado con los datos de la causa y del cliente, borrador asistido por IA y **exportación a .docx** (el formato que usan los abogados), no solo TXT.
4. **Módulo de clientes** (ficha, RUT, contacto, causas asociadas) y **documentos por causa** (subir PDF/escaneos, almacenamiento cifrado).
5. **Sincronización con Google Calendar / Outlook** para audiencias.

**Diferenciadores (fase posterior)**
6. **IA con fuentes reales (RAG)** sobre textos de BCN LeyChile (tiene datos abiertos) en vez de una lista fija de ~10 artículos por materia; más materias (hoy solo Familia, Laboral, Civil, Penal: faltan Tributario, Administrativo, Comercial, Consumidor, etc.).
7. **Jurisprudencia**: hoy son dos enlaces (`app/jurisprudencia/page.tsx`). Buscador con enlaces verificables a fuentes oficiales; nunca sentencias generadas por la IA.
8. **Chat sobre la causa**: preguntar a la IA con el contexto de la causa y sus documentos.
9. **Estudios jurídicos multiusuario**: roles (socio, abogado, asistente), causas compartidas, asignación de tareas, bitácora.
10. **Honorarios y cobranza**: registro de horas/honorarios, recordatorios de pago (boleta de honorarios en SII como enlace o integración).
11. Integración con la Oficina Judicial Virtual del PJUD: no hay API pública oficial conocida; el *scraping* es frágil y riesgoso. Mejor importar notificaciones por correo o ingreso manual del ROL, y evaluar a futuro.

**Calidad**
12. Onboarding: los datos de ejemplo (`lib/ejemplo.ts`, `InicializadorDatos`) pasan a ser un **modo demo** para quien no se ha registrado, no datos que se mezclan con los reales.
13. Exportar e importar todo (portabilidad exigida por la ley y genera confianza).
14. Modo oscuro, accesibilidad (WCAG AA), atajos de teclado.

## 5. Arquitectura recomendada

- **Mantener Next.js** (web + PWA) como única base de código.
- **Supabase** (Postgres + Auth + Storage + Row Level Security), región São Paulo por latencia; ORM Drizzle. Alternativa: Neon + Auth.js. Antes de tocar código de rutas/middleware, revisar `node_modules/next/dist/docs/` (Next 16 cambió convenciones, p. ej. `middleware` → `proxy`).
- **Modelo de datos**: `organizaciones` (estudio o usuario individual) → `miembros` → `clientes`, `causas`, `plazos`, `audiencias`, `documentos`, `actividad` (reutilizar los tipos de `lib/types.ts` como punto de partida), `suscripciones`, `uso_ia`.
- **Offline**: conservar Zustand + persist como caché; mutaciones en cola que se sincronizan al volver la conexión (empezar simple: «última escritura gana» por registro).
- **Migración de usuarios del MVP**: al registrarse, ofrecer subir lo que hay en `localStorage` (clave `lex:v1`).
- **Pagos en Chile** (verificar condiciones actuales de cada uno): Mercado Pago Suscripciones o Flow.cl para cobrar en CLP con tarjetas locales; un *merchant of record* (Paddle, Lemon Squeezy) si se apunta a otros países. Siempre con webhooks idempotentes y estado de suscripción en la BD.
- **Observabilidad**: Sentry (errores), registros estructurados, analítica respetuosa de la privacidad (PostHog/Plausible), CI con GitHub Actions corriendo `npm test`, `npm run lint` y `npm run e2e`.

## 6. App "descargable"

- **Android**: publicar la PWA en Google Play como TWA (Bubblewrap/PWABuilder). Bajo costo, misma base de código.
- **iOS**: Apple exige un envoltorio nativo (Capacitor) y aporta valor real (push confiable, Face ID). **Ojo con las reglas de compras dentro de la app**: lo más simple es vender la suscripción en la web y que la app solo permita iniciar sesión; revisar las reglas vigentes de Apple sobre enlaces de pago externos según el país.
- Escritorio: la PWA instalable ya cubre Windows/macOS.

## 7. Modelo de suscripción (hipótesis a validar con entrevistas)

| Plan | Para quién | Incluye |
|---|---|---|
| Gratis / prueba 14 días | Probar | Hasta X causas, pocos análisis IA, sin exportar .docx |
| Profesional (mensual / anual con ~2 meses gratis) | Abogado independiente | Causas ilimitadas, recordatorios, cuota IA mensual, plantillas, documentos |
| Estudio (por usuario) | 2–20 abogados | Todo lo anterior + multiusuario, roles, causas compartidas, soporte prioritario |

Calcular el costo de IA por análisis antes de fijar precios y poner tope de uso por plan.

## 8. Hoja de ruta por fases

1. **Fase 0 · Validación (2–4 semanas)**: 10–15 entrevistas con abogados; landing con lista de espera y precio tentativo; decidir público (sección 3) y nombre/marca.
2. **Fase 1 · Fundaciones SaaS**: auth + BD + RLS, migrar `lib/store.ts` a backend con caché local, modo demo, importación desde `localStorage`, IA de pago tras `lib/ia/proveedor.ts`, cuotas por usuario, seguridad (CSP, limpieza de caché al cerrar sesión), CI y Sentry, T&C y privacidad (Ley 21.719).
3. **Fase 2 · Monetización**: planes, checkout, webhooks, *entitlements* en servidor (no solo en la UI), portal de suscripción, prueba gratis, boletas.
4. **Fase 3 · Producto que retiene**: plazos hábiles con feriados, recordatorios, clientes, documentos, redactor con plantillas y .docx, calendario.
5. **Fase 4 · Diferenciación IA**: RAG sobre BCN, más materias, chat sobre la causa, jurisprudencia verificable.
6. **Fase 5 · Distribución**: Google Play (TWA), App Store (Capacitor), multiusuario para estudios, marketing.

## 9. Archivos del MVP que más cambian

- `lib/store.ts`, `lib/almacenamiento-seguro.ts`, `components/layout/InicializadorDatos.tsx`, `lib/ejemplo.ts` → backend + caché + modo demo.
- `app/api/analyze/route.ts`, `lib/ia/gemini.ts`, `lib/ia/limitador.ts` → auth obligatoria, proveedor abstracto, cuotas persistentes.
- `lib/fechas.ts` → cálculo de días hábiles y feriados (con tests exhaustivos).
- `lib/plantilla-escrito.ts`, `components/redactor/Redactor.tsx` → plantillas múltiples + .docx.
- `lib/data/*` → contenido en BD con versión y fecha de verificación.
- `components/causas/AvisoDatos.tsx` (aviso «no ingreses datos reales») → se retira solo cuando el backend sea seguro y esté la política de privacidad.
- `app/sw.ts`, `next.config.ts` → reglas de caché seguras y cabeceras.

## 10. Cómo verificar cada fase

- **Fase 1**: tests de RLS (un usuario no ve datos de otro, probado con dos cuentas reales en E2E); E2E de registro → crear causa → abrir en otro navegador; prueba offline → reconectar → datos sincronizados; cerrar sesión deja la caché vacía.
- **Fase 2**: flujo completo en el entorno de pruebas del procesador (alta, renovación, pago rechazado, cancelación) y comprobar que el servidor bloquea funciones premium sin suscripción activa.
- **Fase 3**: tabla de casos de plazos validada por un abogado (con feriados, fines de semana y cambios de año) como tests unitarios de `lib/fechas.ts`.
- **Siempre**: `npm test`, `npm run lint`, `npm run e2e` en CI; revisión legal de T&C y privacidad antes de cobrar.
