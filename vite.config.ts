import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the built site works from any folder of any host.
  base: './',
  test: { include: ['tests/**/*.test.ts'] },
});
