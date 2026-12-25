import { defineConfig } from "@playwright/test";

if (process.env.EIPET_TEST !== "true" || process.env.EIPET_PROVIDER !== "simulated") {
  throw new Error("Rode pnpm e2e ou pnpm contract na raiz para usar o banco descartável.");
}

const port = process.env.EIPET_E2E_PORT ?? "3000";
if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) throw new Error("Porta web inválida");
const baseURL = `http://127.0.0.1:${port}`;
const server = { reuseExistingServer: false, timeout: 180000 };
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  reporter: process.env.GITHUB_ACTIONS ? [["list"], ["github"]] : "list",
  forbidOnly: !!process.env.CI,
  use: { baseURL },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
      },
    },
    ...(process.env.EIPET_WEBKIT === "1"
      ? [
          {
            name: "webkit",
            testMatch: "**/motion.spec.ts",
            use: { browserName: "webkit" as const },
          },
        ]
      : []),
  ],
  webServer: [
    {
      ...server,
      command: "pnpm -w api",
      env: { EIPET_LOCAL_ORIGINS: `${baseURL},http://localhost:${port}` },
      url: "http://127.0.0.1:8090/api/health",
    },
    {
      ...server,
      env: { EIPET_DEVICE_TOKEN: "" },
      command: `pnpm ${process.env.CI ? "start" : "dev"} --port ${port}`,
      url: baseURL,
    },
  ],
});
