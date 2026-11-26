import type { NextConfig } from "next";
import { withSerwist } from "@serwist/turbopack";

const nextConfig: NextConfig = {
  // cacheComponents queda desactivado: la app no usa caché de servidor (todo es client-side)
  // y la ruta de Serwist para Turbopack requiere config de segmento incompatible con él.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withSerwist(nextConfig);
