import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

// Zona horaria de Chile para que los tests de fechas reflejen el uso real.
process.env.TZ = "America/Santiago";

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    include: ["lib/**/*.test.ts", "app/**/*.test.ts", "scripts/**/*.test.ts"],
    exclude: ["e2e/**", "node_modules/**"],
    environment: "node",
  },
});
