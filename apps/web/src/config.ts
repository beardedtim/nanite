/** Where the browser sends API requests when `VITE_API_BASE_URL` is unset. */
const defaultApiBaseUrl = "/api";

/**
 * The API's base URL, from `VITE_API_BASE_URL` at build time. The default,
 * `/api`, is this app's own origin, which Vite's dev server proxies to the API
 * (see `vite.config.ts` and `.env.example`).
 */
export const apiBaseUrl: string =
  import.meta.env.VITE_API_BASE_URL || defaultApiBaseUrl;
