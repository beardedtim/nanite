/// <reference types="vite/client" />

/** The variables the app reads from `import.meta.env`; see `.env.example`. */
interface ImportMetaEnv {
  /** Where the browser sends API requests. Defaults to `/api`. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
