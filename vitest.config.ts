import { defineConfig } from 'vitest/config';

// Playwright owns tests/e2e. Unit tests live in src or tests/unit.
export default defineConfig({
  test: { include: ['{src,tests/unit}/**/*.test.{ts,tsx}'] },
});
