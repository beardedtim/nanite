// Asks the real API, in process, for /v0/manifest with a range of tokens, and
// prints each status and body. Tokens are signed by the API tests' own key
// pair and checked by the production verifier (`createJwtVerifier`).
// Run from the repo root:
//   pnpm --filter @nanite/service-api exec tsx ../../.verification/feat-public-and-authed-shells/api-manifest/manifest-demo.mts
import { createApi } from "../../../services/api/src/api.ts";
import { signToken, verifier } from "../../../services/api/test/tokens.ts";

const username = "preferred_username";

const api = createApi({
  // No route under /v0 reaches the database.
  sql: undefined as never,
  log: (message, cause) => console.log("logged:", message, cause),
  verifyToken: verifier(),
});

const cases: [string, () => Promise<RequestInit>][] = [
  ["preferred_username alice", async () => bearer(await signToken({ claims: { [username]: "alice" } }))],
  ["no preferred_username", async () => bearer(await signToken())],
  ["empty preferred_username", async () => bearer(await signToken({ claims: { [username]: "" } }))],
  ["preferred_username 123", async () => bearer(await signToken({ claims: { [username]: 123 } }))],
  ["no token", async () => ({})],
  ["token with no sub", async () => bearer(await signToken({ without: ["sub"] }))],
];

function bearer(token: string): RequestInit {
  return { headers: { authorization: `Bearer ${token}` } };
}

for (const [name, init] of cases) {
  const response = await api.request("/v0/manifest", await init());
  console.log(`${name}: ${response.status} ${await response.text()}`);
}
const hello = await api.request("/v0/hello", bearer(await signToken()));
console.log(`GET /v0/hello with a valid token: ${hello.status} ${await hello.text()}`);
