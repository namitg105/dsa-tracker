import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 25000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4191",
    viewport: { width: 1366, height: 900 },
    timezoneId: "Asia/Kolkata",
    channel: process.env.DSA_BROWSER_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node build.js && node server.js",
    url: "http://127.0.0.1:4191",
    env: { PORT: "4191" },
    reuseExistingServer: false,
    timeout: 30000,
  },
});
