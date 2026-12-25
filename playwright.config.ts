import { defineConfig } from "@playwright/test";

const PORT = 3210;

// Optional: point at an existing Chromium when Playwright's own download is
// unavailable (e.g. restricted networks). Unset in CI.
const chromiumPath = process.env.UI_REVIEW_E2E_CHROMIUM_PATH;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    launchOptions: chromiumPath
      ? { executablePath: chromiumPath, args: ["--no-sandbox"] }
      : undefined,
  },
  webServer: {
    command: `npm run build && npm --workspace examples/next run dev -- --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
