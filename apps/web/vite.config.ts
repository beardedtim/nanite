import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { loadEnv, type ProxyOptions } from "vite";
import { defineConfig } from "vitest/config";
import { browserTests } from "../../vitest.browser.config.mjs";

const PORT = 5173;

/** Where the API listens in development (services/api's default port). */
const defaultApiProxyTarget = "http://localhost:8787";

/** This app's folder, where Vite looks for `.env` files. */
const appDir = fileURLToPath(new URL(".", import.meta.url));

/**
 * Forwards `/api/*` to the API with `/api` stripped, so the browser calls the
 * API on its own origin: `/api/v0/manifest` reaches `GET /v0/manifest`.
 */
function apiProxy(target: string): Record<string, ProxyOptions> {
  return {
    "/api/": {
      target,
      changeOrigin: true,
      rewrite: (path) => path.slice("/api".length),
    },
  };
}

export default defineConfig(({ mode }) => {
  // The empty prefix reads every variable, not only `VITE_*` ones, from the
  // environment and from `.env` files here (`.env.local` too).
  const env = loadEnv(mode, appDir, "");
  const proxy = apiProxy(env.API_PROXY_TARGET || defaultApiProxyTarget);
  return {
    plugins: [react()],
    server: { port: PORT, strictPort: true, proxy },
    preview: { port: PORT, strictPort: true, proxy },
    test: {
      include: ["test/**/*.test.tsx", "src/**/*.test.tsx"],
      ...browserTests(playwright()),
    },
  };
});
