// The service's public entry. Nothing imports it at runtime: only the client
// adapters' contract tests do, to run the API in-process.
export type { ApiDependencies, Log } from "./src/api";
export { createApi } from "./src/api";
export type { User, VerifyToken } from "./src/auth/verifyToken";
export { migrate } from "./src/migrate";
