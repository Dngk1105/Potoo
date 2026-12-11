import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import boundaries from "eslint-plugin-boundaries";
import prettier from "eslint-config-prettier/flat";
import jsxA11y from "eslint-plugin-jsx-a11y";
import sonarjs from "eslint-plugin-sonarjs";
import betterTailwind from "eslint-plugin-better-tailwindcss";
import youMightNotNeedAnEffect from "eslint-plugin-react-you-might-not-need-an-effect";

// Folder boundaries: see the "Thư mục" table in docs/architecture.md.
// Another element may be imported only through its index.ts.
const ENTRY = "index.{ts,tsx}";
const CORE_SHARED = ["core-ui", "core-auth", "core-config", "core-db"];
const CORE_ALL = ["core-contracts", "core-adapters", "core-vision", ...CORE_SHARED];

const viaEntry = (types) => ({ to: { element: { types, fileInternalPath: ENTRY } } });

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  sonarjs.configs.recommended,
  youMightNotNeedAnEffect.configs.recommended,
  {
    // All the recommended accessibility rules; eslint-config-next registers the plugin with only six.
    files: ["**/*.tsx"],
    settings: {
      // What our components render, so that the rules see through them.
      "jsx-a11y": { components: { Button: "button", Link: "a", Image: "img", Input: "input" } },
    },
    rules: jsxA11y.flatConfigs.recommended.rules,
  },
  {
    // Prettier owns formatting, so only correctness rules here (unknown classes, conflicts).
    files: ["**/*.{ts,tsx}"],
    plugins: { "better-tailwindcss": betterTailwind },
    settings: { "better-tailwindcss": { entryPoint: "app/globals.css" } },
    rules: { ...betterTailwind.configs["correctness-error"].rules },
  },
  {
    plugins: { boundaries },
    settings: {
      "import/resolver": { typescript: { alwaysTryTypes: true } },
      "boundaries/elements": [
        { type: "app", pattern: "app" },
        { type: "server", pattern: "server/*", capture: ["name"] },
        { type: "core-contracts", pattern: "core/contracts" },
        { type: "core-adapters", pattern: "core/adapters" },
        { type: "core-ui", pattern: "core/ui" },
        { type: "core-auth", pattern: "core/auth" },
        { type: "core-config", pattern: "core/config" },
        { type: "core-db", pattern: "core/db" },
        { type: "core-vision", pattern: "core/vision" },
        // Layers, see docs/architecture.md: app > screen > capability > core.
        { type: "screen", pattern: "modules/{lobby,booth,gallery,studio}", capture: ["name"] },
        { type: "strip", pattern: "modules/strip" },
        {
          type: "capability",
          pattern: "modules/{room,theme,effects,group-slot}",
          capture: ["name"],
        },
      ],
    },
    rules: {
      ...boundaries.configs.recommended.rules,
      "boundaries/dependencies": [
        2,
        {
          default: "disallow",
          message:
            "{{ from.element.types.[0] }} must not import {{ to.element.types.[0] }} here. See the folder table in docs/architecture.md; import other elements only through their index.ts.",
          policies: [
            {
              from: { element: { type: "app" } },
              allow: viaEntry([...CORE_ALL, "screen", "capability", "strip", "server"]),
            },
            // Secrets and the admin client live in server/, so only app/ may import it.
            {
              from: { element: { type: "server" } },
              allow: viaEntry(["server", "core-contracts", "core-config", "core-db"]),
            },
            // A screen never imports another screen; screens link by route.
            {
              from: { element: { type: "screen" } },
              allow: viaEntry([...CORE_ALL, "capability", "strip"]),
            },
            // Capabilities never import each other, except that all may use strip.
            {
              from: { element: { type: "capability" } },
              allow: viaEntry([...CORE_ALL, "strip"]),
            },
            { from: { element: { type: "strip" } }, allow: viaEntry(CORE_ALL) },
            {
              from: { element: { type: "core-adapters" } },
              allow: viaEntry(["core-contracts", "core-db", "core-config"]),
            },
            { from: { element: { types: CORE_SHARED } }, allow: viaEntry(["core-contracts"]) },
          ],
        },
      ],
    },
  },
  // Must stay last: turns off rules that conflict with Prettier.
  prettier,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".archify/**",
    "public/vision/**",
    ".agents/skills/archify/**",
    ".claude/skills/archify/**",
    // Agent skill folders are third-party tooling, not our code.
    ".agent/**",
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".gemini/**",
    ".github/skills/**",
    ".impeccable/**",
  ]),
]);

export default eslintConfig;
