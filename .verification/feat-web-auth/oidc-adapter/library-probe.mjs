// Runs the installed oidc-client-ts (the real library, from
// packages/adapters/node_modules) against a fake Keycloak, to answer the
// questions in this node's hand-off notes (a)–(d). See SUMMARY.md for the
// source lines behind each answer.
//
// Run from packages/adapters, so `oidc-client-ts` resolves from there:
//   cd packages/adapters && node --input-type=module < <abs path>/library-probe.mjs
//
// The fake Keycloak is a `fetch` replacement. "Stopping Keycloak" makes every
// fetch fail, as a refused connection does in a browser.
import {
  InMemoryWebStorage,
  UserManager,
  WebStorageStateStore,
} from "oidc-client-ts";

const authority = "http://keycloak.test/realms/nanite";
const clientId = "nanite-web";
const origin = "http://app.test";
const endSessionEndpoint = `${authority}/protocol/openid-connect/logout`;

let keycloakUp = true;
const fetched = [];

function base64Url(json) {
  return Buffer.from(JSON.stringify(json)).toString("base64url");
}

function idToken(sub) {
  const now = Math.floor(Date.now() / 1000);
  return `${base64Url({ alg: "none" })}.${base64Url({
    iss: authority,
    aud: clientId,
    sub,
    preferred_username: "alice",
    iat: now,
    exp: now + 300,
  })}.`;
}

globalThis.fetch = async (input) => {
  const url = String(input);
  fetched.push(url);
  if (!keycloakUp) {
    throw new TypeError("Failed to fetch (Keycloak is stopped)");
  }
  const json = (body) =>
    new Response(JSON.stringify(body), {
      headers: { "Content-Type": "application/json" },
    });
  if (url === `${authority}/.well-known/openid-configuration`) {
    return json({
      issuer: authority,
      authorization_endpoint: `${authority}/protocol/openid-connect/auth`,
      token_endpoint: `${authority}/protocol/openid-connect/token`,
      end_session_endpoint: endSessionEndpoint,
    });
  }
  if (url === `${authority}/protocol/openid-connect/token`) {
    return json({
      access_token: "access-token",
      refresh_token: "refresh-token",
      id_token: idToken("user-1"),
      token_type: "Bearer",
      expires_in: 300,
      scope: "openid profile",
    });
  }
  return new Response("not found", { status: 404 });
};

/** A redirect navigator that records where it was sent, like a browser tab. */
function recordingNavigator() {
  const visited = [];
  return {
    visited,
    prepare: async () => ({
      navigate: async ({ url }) => {
        visited.push(url);
        return { url };
      },
      close: () => undefined,
    }),
    callback: async () => undefined,
  };
}

const userStorage = new InMemoryWebStorage();
const stateStorage = new InMemoryWebStorage();

function manager(navigator) {
  return new UserManager(
    {
      authority,
      client_id: clientId,
      redirect_uri: `${origin}/auth/callback`,
      post_logout_redirect_uri: `${origin}/`,
      response_type: "code",
      scope: "openid profile",
      userStore: new WebStorageStateStore({ store: userStorage }),
      stateStore: new WebStorageStateStore({ store: stateStorage }),
    },
    navigator,
  );
}

let failures = 0;
function check(label, ok) {
  console.log(`${ok ? "OK  " : "FAIL"} ${label}`);
  if (!ok) {
    failures += 1;
  }
}

async function outcome(promise) {
  try {
    return { resolved: String(await promise) };
  } catch (error) {
    return { rejected: `${error.name}: ${error.message}` };
  }
}

const storedKey = () =>
  Array.from({ length: userStorage.length }, (_, index) =>
    userStorage.key(index),
  );

// --- (d) and (b): one page lifetime, like the SPA after a sign-in ---------
console.log("\n== One page lifetime: sign in, callback, then sign out ==");
const tab = recordingNavigator();
const page = manager(tab);

await page.signinRedirect({ state: "/notes?x=1" });
const authorizeUrl = new URL(tab.visited.at(-1));
const state = authorizeUrl.searchParams.get("state");
console.log("signinRedirect went to", authorizeUrl.origin + authorizeUrl.pathname);
check(
  "the authorize URL carries an S256 PKCE challenge",
  authorizeUrl.searchParams.get("code_challenge_method") === "S256",
);

const callbackUrl = `${origin}/auth/callback?code=abc&state=${state}`;
const signedIn = await page.signinRedirectCallback(callbackUrl);
check(
  `the callback returns the User with state ${JSON.stringify(signedIn.state)}`,
  signedIn.state === "/notes?x=1" && signedIn.profile.sub === "user-1",
);
check(
  `the callback stored the User (keys: ${storedKey().join(", ")})`,
  (await page.getUser())?.profile.sub === "user-1",
);

const reused = await outcome(page.signinRedirectCallback(callbackUrl));
console.log("(d) the same callback URL again:", JSON.stringify(reused));
check(
  "(d) a reused callback URL rejects: its state was removed from storage",
  reused.rejected?.includes("No matching state found in storage") === true,
);

const discoveryFetches = () =>
  fetched.filter((url) => url.endsWith("/.well-known/openid-configuration"))
    .length;
console.log("discovery fetches so far:", discoveryFetches());

keycloakUp = false;
console.log("-- Keycloak stopped --");
const fetchesBefore = fetched.length;
const signOutCached = await outcome(page.signoutRedirect());
console.log("(b) signoutRedirect:", JSON.stringify(signOutCached));
console.log("(b) navigated to:", tab.visited.at(-1));
check(
  "(b) with Keycloak stopped, signoutRedirect still navigates to the cached end-session endpoint and resolves (no fetch made)",
  "resolved" in signOutCached &&
    tab.visited.at(-1).startsWith(endSessionEndpoint) &&
    fetched.length === fetchesBefore,
);
check("(b) and the User was removed first", (await page.getUser()) === null);

// --- (a): a fresh page (after a reload), Keycloak stopped ------------------
console.log("\n== After a reload: a stored User, Keycloak stopped ==");
keycloakUp = true;
const before = recordingNavigator();
const beforeReload = manager(before);
await beforeReload.signinRedirect({ state: "/" });
const state2 = new URL(before.visited.at(-1)).searchParams.get("state");
await beforeReload.signinRedirectCallback(
  `${origin}/auth/callback?code=abc&state=${state2}`,
);
check("a User is stored", (await beforeReload.getUser()) !== null);

keycloakUp = false;
console.log("-- page reloaded, Keycloak stopped --");
const reloadedTab = recordingNavigator();
const reloaded = manager(reloadedTab); // a new UserManager: no metadata cached
const signOutDown = await outcome(reloaded.signoutRedirect());
console.log("(a) signoutRedirect:", JSON.stringify(signOutDown));
check(
  "(a) signoutRedirect rejects when discovery cannot be fetched",
  "rejected" in signOutDown && reloadedTab.visited.length === 0,
);
check(
  "(a) yet the User was already removed: removeUser runs before the discovery fetch",
  (await reloaded.getUser()) === null,
);

// --- (d): ?error=… on the callback -----------------------------------------
console.log("\n== A callback carrying ?error=… ==");
keycloakUp = true;
const errorTab = recordingNavigator();
const errorPage = manager(errorTab);
await errorPage.signinRedirect({ state: "/notes" });
const state3 = new URL(errorTab.visited.at(-1)).searchParams.get("state");
const errorCallback = `${origin}/auth/callback?error=invalid_request&error_description=Missing+parameter%3A+code_challenge_method&state=${state3}&iss=${encodeURIComponent(authority)}`;
const withError = await outcome(errorPage.signinRedirectCallback(errorCallback));
console.log("(d) ?error=… with a known state:", JSON.stringify(withError));
check(
  "(d) a callback with ?error=… rejects (ErrorResponse) and stores no User",
  withError.rejected?.startsWith("ErrorResponse") === true &&
    (await errorPage.getUser()) === null,
);
const errorNoState = await outcome(
  errorPage.signinRedirectCallback(`${origin}/auth/callback?error=access_denied`),
);
console.log("(d) ?error=… with no state:", JSON.stringify(errorNoState));
check(
  "(d) a callback with no state rejects",
  errorNoState.rejected?.includes("No state in response") === true,
);
const noCallback = await outcome(
  errorPage.signinRedirectCallback(`${origin}/auth/callback`),
);
console.log("(d) /auth/callback with no query:", JSON.stringify(noCallback));
check("(d) a bare /auth/callback rejects", "rejected" in noCallback);

// --- (c): the real RedirectNavigator and a bfcache restore -----------------
console.log("\n== The real RedirectNavigator: Back from Keycloak (bfcache) ==");
const assigned = [];
const fakeWindow = new EventTarget();
fakeWindow.location = {
  href: `${origin}/notes?x=1`,
  assign: (url) => assigned.push(url),
  replace: (url) => assigned.push(url),
};
fakeWindow.self = fakeWindow;
fakeWindow.top = fakeWindow;
fakeWindow.stop = () => undefined;
globalThis.window = fakeWindow;

const realNavigatorPage = manager(); // default RedirectNavigator
let settled = "pending";
realNavigatorPage.signinRedirect({ state: "/notes?x=1" }).then(
  (value) => {
    settled = `resolved (${JSON.stringify(value)})`;
  },
  (error) => {
    settled = `rejected (${error.message})`;
  },
);
await new Promise((resolve) => setTimeout(resolve, 50));
console.log("(c) location.assign called with the authorize URL:", assigned.length === 1);
console.log("(c) before any pageshow:", settled);
check("(c) signinRedirect stays pending while the page is leaving", settled === "pending");
fakeWindow.dispatchEvent(new Event("pagehide"));
await new Promise((resolve) => setTimeout(resolve, 50));
console.log("(c) after pagehide:", settled);
check("(c) pagehide does not settle it", settled === "pending");
fakeWindow.dispatchEvent(new Event("pageshow")); // what a bfcache restore fires
await new Promise((resolve) => setTimeout(resolve, 50));
console.log("(c) after pageshow (bfcache restore):", settled);
check("(c) pageshow RESOLVES signinRedirect (it never rejects)", settled.startsWith("resolved"));

console.log(failures === 0 ? "\nall probes OK" : `\n${failures} probe(s) FAILED`);
process.exit(failures === 0 ? 0 : 1);
