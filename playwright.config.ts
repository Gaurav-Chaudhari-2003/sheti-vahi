import { defineConfig } from "@playwright/test";

// Tests the built app (run `npm run build` first), in the Chrome already on this machine.
export default defineConfig({
  // CLOUD=1 runs against the Firebase emulators; see "npm run test:cloud".
  testDir: process.env.CLOUD ? "tests/cloud" : "tests/e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:3210",
    channel: "chrome",
    viewport: { width: 390, height: 800 },
    locale: "mr-IN",
    timezoneId: "Asia/Kolkata",
    trace: "retain-on-failure",
  },
  webServer: { command: "npm start", env: { PORT: "3210" }, url: "http://localhost:3210", reuseExistingServer: false },
});
