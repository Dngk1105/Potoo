import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import betterTailwind from "eslint-plugin-better-tailwindcss";
import boundaries from "eslint-plugin-boundaries";
import i18next from "eslint-plugin-i18next";
import jsxA11y from "eslint-plugin-jsx-a11y";
import perfectionist from "eslint-plugin-perfectionist";
import youMightNotNeedAnEffect from "eslint-plugin-react-you-might-not-need-an-effect";
import sonarjs from "eslint-plugin-sonarjs";
import { defineConfig, globalIgnores } from "eslint/config";

// Folder boundaries: see the "Thư mục" table in docs/architecture.md.
// Another element may be imported only through its index.ts.
const ENTRY = "index.{ts,tsx}";
const CORE_SHARED = ["core-ui", "core-auth", "core-config", "core-db"];
const CORE_ALL = ["core-contracts", "core-adapters", "core-vision", ...CORE_SHARED];

const viaEntry = (types) => ({ to: { element: { types, fileInternalPath: ENTRY } } });

// Letters only Vietnamese uses, so that English text and symbols never match.
const VIETNAMESE_LETTER = "[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  sonarjs.configs.recommended,
  youMightNotNeedAnEffect.configs.recommended,
  {
    // Floating promises are caught by the type-aware no-floating-promises in CI (eslint.typed.config.mjs),
    // which accepts an intentional `void`, so sonarjs/void-use would only fight it.
    rules: {
      "sonarjs/void-use": "off",
      // disallowTypeAnnotations off: vitest mocks need `typeof import("...")`.
      "@typescript-eslint/consistent-type-imports": ["error", { disallowTypeAnnotations: false }],
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": "allow-with-description", minimumDescriptionLength: 10 },
      ],
    },
  },
  {
    // One import order everywhere, fixed by `eslint --fix`: packages, then @/ paths, then relative.
    plugins: { perfectionist },
    rules: {
      "perfectionist/sort-imports": [
        "error",
        { type: "natural", internalPattern: ["^@/.+"], newlinesBetween: "ignore" },
      ],
    },
  },
  // Layers inside a module: ui -> state -> data, logic. A lower layer never imports a higher one,
  // and logic stays pure. See "Trong module" in docs/architecture.md.
  ...[
    { layer: "logic", banned: ["ui", "state", "data"] },
    { layer: "data", banned: ["ui", "state"] },
    { layer: "state", banned: ["ui"] },
  ].map(({ layer, banned }) => ({
    files: [`modules/*/${layer}/**/*.{ts,tsx}`],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: banned.map((name) => ({
            regex: `^\\.\\./(\\.\\./)*${name}/`,
            message: `${layer}/ must not import ${name}/: modules import downward only (ui -> state -> data, logic).`,
          })),
        },
      ],
    },
  })),
  {
    // Dev scripts run git, npx and docker from PATH on purpose, on developer machines and in CI.
    files: ["scripts/**"],
    rules: { "sonarjs/no-os-command-from-path": "off" },
  },
  {
    // Caps file size so new code is split early. Tests, generated types and the dev sandbox are exempt.
    files: ["**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}", "core/db/types.ts", "app/dev/**"],
    rules: {
      "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
    },
  },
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
    // Text a person reads belongs in core/i18n/messages, not in the component. Tests, the dev sandbox and
    // the privacy page (legal text that rarely changes) are left out.
    files: ["app/**/*.tsx", "core/**/*.tsx", "modules/**/*.tsx"],
    ignores: ["**/*.test.tsx", "app/dev/**", "app/privacy/**"],
    plugins: { i18next },
    rules: { "i18next/no-literal-string": ["error", { mode: "jsx-text-only" }] },
  },
  {
    // The same rule for text in props, toast() and plain functions: any string with Vietnamese letters
    // is a sentence that should be a message. Words without accents are not caught; review those.
    files: ["app/**/*.{ts,tsx}", "core/**/*.{ts,tsx}", "modules/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}", "app/dev/**", "app/privacy/**", "core/i18n/**"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: `Literal[value=/${VIETNAMESE_LETTER}/i]`,
          message: "Put Vietnamese text in core/i18n/messages and read it with t() or translate().",
        },
        {
          selector: `TemplateElement[value.cooked=/${VIETNAMESE_LETTER}/i]`,
          message: "Put Vietnamese text in core/i18n/messages and read it with t() or translate().",
        },
      ],
    },
  },
  {
    // A module root holds only index.ts; code goes in logic/, data/, state/ or ui/.
    // After the Vietnamese-text rule on purpose: this one replaces it for such files.
    files: ["modules/*/*.{ts,tsx}"],
    ignores: ["modules/*/index.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Program",
          message:
            "Only index.ts may sit at a module root. Move this file into logic/, data/, state/ or ui/.",
        },
      ],
    },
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
    // Agent skill folders are third-party tooling, not our code.
    ".agent/**",
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".gemini/**",
    ".impeccable/**",
    ".github/modernize/**",
  ]),
]);

export default eslintConfig;
