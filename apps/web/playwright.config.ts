import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3000";
const server = { reuseExistingServer: !process.env.CI, timeout: 180000 };
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  reporter: "list",
  forbidOnly: !!process.env.CI,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: [
    { ...server, command: "pnpm -w api", url: "http://127.0.0.1:8090/api/health" },
    { ...server, command: process.env.CI ? "pnpm start" : "pnpm dev", url: baseURL },
  ],
});
