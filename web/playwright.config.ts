import { defineConfig, devices } from "@playwright/test";

const python = process.env.BRIDGE_PYTHON ?? "../.venv/bin/python";
/** Set when the machine already has a browser that Playwright did not install. */
const executablePath = process.env.BRIDGE_CHROMIUM;
const launchOptions = { args: ["--autoplay-policy=no-user-gesture-required", ...(executablePath ? ["--no-sandbox", "--headless=new"] : [])], ...(executablePath ? { executablePath } : {}) };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  timeout: 40_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  // The guided tour opens on a first visit. Tests start with it already seen, and the tour has its own test.
  use: {
    baseURL: "http://127.0.0.1:8100",
    trace: "retain-on-failure",
    launchOptions,
    storageState: { cookies: [], origins: [{ origin: "http://127.0.0.1:8101", localStorage: [{ name: "bridge.toured", value: "1" }] }] },
  },
  projects: [
    { name: "computer", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      command: `${python} -m uvicorn --factory tests.e2e_app:create --port 8100`,
      cwd: "../server",
      url: "http://127.0.0.1:8100/api/health",
      reuseExistingServer: false,
    },
    { command: "npx vite preview --port 8101 --strictPort --host 127.0.0.1", url: "http://127.0.0.1:8101/", reuseExistingServer: false },
  ],
});
