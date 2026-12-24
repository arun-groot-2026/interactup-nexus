import { defineConfig } from 'vitest/config';

// Playwright owns tests/e2e. Unit tests sit next to the code they cover.
export default defineConfig({
  test: { include: ['src/**/*.test.{ts,tsx}'] },
});
