/// <reference types="node" />
import { defineConfig, devices } from '@playwright/test';

// BASE_URL tests a site that is already running, such as the live one.
// Without it, Playwright serves the existing dist folder, so build first.
const port = Number(process.env.PORT ?? 4416);
const external = process.env.BASE_URL;
const baseURL = (external ?? `http://localhost:${port}/interactup-nexus`).replace(/\/*$/, '/');

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 4 : undefined,
  timeout: 20_000,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    channel: process.env.PW_CHANNEL,
    screenshot: 'only-on-failure',
  },
  webServer: external
    ? undefined
    : { command: `npx astro preview --ignore-lock --port ${port}`, url: baseURL, reuseExistingServer: false, timeout: 20_000 },
});
