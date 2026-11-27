import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  timeout: 90_000,
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:8099", trace: "retain-on-failure" },
  webServer: { command: "python3 scripts/serve.py 8099", url: "http://localhost:8099/index.html", reuseExistingServer: !process.env.CI },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },          // mouse drag
    { name: "android", use: { ...devices["Pixel 7"] } },                 // real touch drag (Chromium)
    // Safari engine, tap-to-place. On CI, WebKit renders without a GPU, so animations are turned off there.
    { name: "iphone", use: { ...devices["iPhone 14"], ...(process.env.CI ? { contextOptions: { reducedMotion: "reduce" } } : {}) } },
  ],
});
