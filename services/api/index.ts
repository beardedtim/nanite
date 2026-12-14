// The service's public entry. Nothing imports it at runtime: only the client
// adapters' contract tests do, to run the API in-process.
export type { ApiDependencies } from "./src/api";
export { createApi } from "./src/api";
export type { User, VerifyToken } from "./src/auth/verifyToken";
export type { Log } from "./src/log";
export { migrate } from "./src/migrate";
export type { Soren } from "./src/search/soren";
