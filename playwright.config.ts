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
    // Sin clave de IA: la demo debe funcionar con la pauta local.
    env: { GEMINI_API_KEY: "" },
  },
});
