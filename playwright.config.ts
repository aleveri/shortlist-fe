import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:5189";
const api = "http://127.0.0.1:8799";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  use: { baseURL, trace: "retain-on-failure" },
  webServer: [
    {
      cwd: process.env.SHORTLIST_BE || "../shortlist-be",
      command: "node scripts/browser-server.ts",
      url: api + "/api/candidates",
    },
    {
      command: "npm run build && npm run preview -- --host 127.0.0.1 --port 5189",
      env: { VITE_API_ORIGIN: "", API_PROXY_TARGET: api },
      url: baseURL,
      timeout: 120000,
    },
  ],
});
