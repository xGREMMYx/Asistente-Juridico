import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3100",
    locale: "es-CL",
    timezoneId: "America/Santiago",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npm run build && npx next start -p 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    // Sin claves de IA (la demo debe funcionar con la pauta local) y con un Supabase ficticio: las pruebas
    // nunca tocan el proyecto real de .env.local, y e2e/chat.spec.ts simula la sesión y las respuestas.
    env: {
      IA_PROVEEDOR: "gemini",
      ANTHROPIC_API_KEY: "",
      GEMINI_API_KEY: "",
      SUPABASE_SECRET_KEY: "",
      CIFRADO_CLAVE_MAESTRA: "",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54399",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "prueba",
    },
  },
});
