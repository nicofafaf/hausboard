import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  // JSX wie in der App (automatische Laufzeit), sonst fehlt React im Test.
  esbuild: { jsx: "automatic" },
  resolve: {
    // Wie in tsconfig: "@/..." zeigt auf das Projekt-Wurzelverzeichnis.
    alias: { "@": root.replace(/\/$/, "") },
  },
  test: {
    include: ["lib/**/*.test.ts"],
    environment: "node",
  },
});
