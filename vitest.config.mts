import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Pruebas de las funciones puras (lib/). Usa el mismo alias "@/" que el resto del proyecto.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: { include: ["lib/**/__tests__/**/*.test.ts"], environment: "node", testTimeout: 60_000 },
});
