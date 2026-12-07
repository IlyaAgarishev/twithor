import { defineConfig } from 'vitest/config';

// Юнит-тесты идут на чистых модулях src/lib и src/scripts:
// ни Astro, ни DOM здесь не нужны - Node-окружение быстрее и проще.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
});
