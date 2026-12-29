/// <reference lib="webworker" />
import { defaultCache } from "@serwist/turbopack/worker";
import { NetworkOnly, Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: {
    cleanupOutdatedCaches: true,
    // /?c=…, /causa?id=…, /actividad?id=…, /analizar?causa=… usan la misma página estática precacheada.
    // Solo estos parámetros: ignorar todos haría que ?_rsc= recibiera HTML en vez del payload RSC.
    ignoreURLParametersMatching: [/^c$/, /^id$/, /^causa$/, /^utm_/],
  },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // La IA y la cuenta siempre van a la red: sin conexión el cliente cae a la pauta local.
    { matcher: ({ url }) => url.pathname.startsWith("/api/"), handler: new NetworkOnly() },
    // Datos de usuario (Supabase u otra API autenticada): nunca a la caché del service worker,
    // para que no queden en el dispositivo tras cerrar sesión.
    {
      matcher: ({ url, request }) =>
        url.origin !== self.location.origin &&
        (request.headers.has("authorization") || /^\/(rest|auth|storage|functions)\/v1\//.test(url.pathname)),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [{ url: "/offline", matcher: ({ request }) => request.destination === "document" }],
  },
});

serwist.addEventListeners();
