// Type-aware lint, too slow for pre-commit, so it runs only in CI and pre-push (npm run lint:typed).
// It holds just the rules that need type information; everything else is in eslint.config.mjs.
// Run with --no-inline-config: disable comments name plugins this config does not load.
import { defineConfig } from "eslint/config";
import nextTs from "eslint-config-next/typescript";
import baseConfig from "./eslint.config.mjs";

const tsBase = nextTs.find((config) => config.name === "typescript-eslint/base");
// Global ignores: entries with only `ignores` (and maybe a name).
const ignores = baseConfig.filter((config) => config.ignores && !config.files && !config.rules);

export default defineConfig([
  ...ignores,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: tsBase.plugins,
    languageOptions: {
      parser: tsBase.languageOptions.parser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    // An intentional fire-and-forget is written `void promise`, which the rule accepts.
    rules: { "@typescript-eslint/no-floating-promises": "error" },
  },
]);
