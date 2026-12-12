// Drives the adapters this node added, through @nanite/adapters' public entry,
// and prints what each answers:
// - createHttpManifestApi against the real API in process, whose tokens are
//   checked by the production verifier (`createJwtVerifier`) with the API
//   tests' own key pair;
// - createOidcAccessToken on a hand-written OIDC manager;
// - createInMemoryManifestApi.
// No database or Docker: no route under /v0 reads the database.
// Run from the repo root:
//   pnpm --filter @nanite/service-api exec tsx ../../.verification/feat-public-and-authed-shells/adapters/adapters-demo.mts
import {
  createHttpManifestApi,
  createInMemoryManifestApi,
  createOidcAccessToken,
  type OidcManager,
  type OidcUser,
} from "../../../packages/adapters/index.ts";
import { createApi } from "../../../services/api/src/api.ts";
import { signToken, verifier } from "../../../services/api/test/tokens.ts";

const api = createApi({
  sql: undefined as never,
  log: (message, cause) => console.log("API logged:", message, cause),
  verifyToken: verifier(),
});

const sent: string[] = [];
const inProcess: typeof fetch = (input, init) => {
  const request = new Request(input, init);
  sent.push(
    `${request.method} ${new URL(request.url).pathname} authorization=${request.headers.get("authorization")?.slice(0, 12) ?? "none"}…`,
  );
  return Promise.resolve(api.fetch(request));
};

async function http(label: string, baseUrl: string, token: string | undefined) {
  sent.length = 0;
  const manifest = createHttpManifestApi({
    baseUrl,
    accessToken: () => Promise.resolve(token),
    fetch: inProcess,
  });
  const result = await manifest.load();
  console.log(`http ${label}: ${JSON.stringify(result)}`);
  console.log(`  requests sent: ${sent.length === 0 ? "none" : sent.join("; ")}`);
}

const alicesToken = await signToken({ claims: { preferred_username: "alice" } });
await http("alice's token", "http://api.test", alicesToken);
await http("alice's token, baseUrl with trailing slashes", "http://api.test///", alicesToken);
await http("no token", "http://api.test", undefined);
await http("a token the API refuses", "http://api.test", "not-a-jwt");

function managerWith(getUser: () => Promise<OidcUser | null>): OidcManager {
  const unused = () => Promise.reject(new Error("not used here"));
  return {
    getUser,
    signinRedirect: unused,
    signinRedirectCallback: unused,
    signoutRedirect: unused,
    removeUser: unused,
  };
}
const user = (expired: boolean | undefined): OidcUser => ({
  profile: { sub: "user-1" },
  expired,
  access_token: "the-access-token",
});
const tokenCases: [string, () => Promise<OidcUser | null>][] = [
  ["stored User", () => Promise.resolve(user(false))],
  ["stored User, token never expires", () => Promise.resolve(user(undefined))],
  ["no stored User", () => Promise.resolve(null)],
  ["expired token", () => Promise.resolve(user(true))],
  ["getUser rejects", () => Promise.reject(new Error("storage blocked"))],
];
for (const [label, getUser] of tokenCases) {
  const token = await createOidcAccessToken(managerWith(getUser))();
  console.log(`oidc token, ${label}: ${JSON.stringify(token) ?? "undefined"}`);
}

console.log(`memory default: ${JSON.stringify(await createInMemoryManifestApi().load())}`);
let current: { id: string; name: string } | undefined;
const forCurrent = createInMemoryManifestApi({ currentUser: () => current });
console.log(`memory currentUser signed out: ${JSON.stringify(await forCurrent.load())}`);
current = { id: "user-1", name: "alice" };
console.log(`memory currentUser alice: ${JSON.stringify(await forCurrent.load())}`);
const held = createInMemoryManifestApi({ holding: true, failing: "unavailable" });
let answered = false;
const waiting = held.load().then((result) => {
  answered = true;
  return result;
});
await new Promise((resolve) => setTimeout(resolve, 50));
console.log(`memory holding: answered before release? ${answered}; calls=${held.calls}`);
held.release();
console.log(`memory after release: ${JSON.stringify(await waiting)}`);
held.succeed();
console.log(`memory after succeed: ${JSON.stringify(await held.load())}; calls=${held.calls}`);
