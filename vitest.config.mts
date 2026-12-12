import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Same alias as tsconfig.json "paths".
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
      // The marker that stops browser code from importing server code. Next.js checks it, not us.
      "server-only": fileURLToPath(
        new URL("./node_modules/next/dist/compiled/server-only/empty.js", import.meta.url),
      ),
    },
  },
  test: {
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
    passWithNoTests: true,
  },
});
