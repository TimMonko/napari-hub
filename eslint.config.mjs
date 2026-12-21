// ESLint for the hub's TypeScript, scripts and .astro files: the recommended
// rules of ESLint, typescript-eslint and eslint-plugin-astro. Formatting is
// Prettier's job, accessibility is checked in the built pages (check-pages).
import js from "@eslint/js";
import astro from "eslint-plugin-astro";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", ".astro/", "node_modules/", "public/", "src/generated/", "src/brand/", ".pixi/"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  astro.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
);
