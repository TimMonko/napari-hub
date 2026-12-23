/// <reference types="vitest/config" />
// Unit tests, with Astro's Vite setup so tests can import site modules.
import { getViteConfig } from "astro/config";

export default getViteConfig({
  test: { include: ["tests/**/*.test.ts"] },
});
