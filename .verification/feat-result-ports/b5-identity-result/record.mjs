// Signs in to the web app on :5206 against the real Keycloak, then signs out
// with Keycloak unreachable, and screenshots each state. Run from apps/web
// with the dev server on :5206 and Keycloak on :8180:
//   (cd apps/web && node --input-type=module < ../../.verification/feat-result-ports/b5-identity-result/record.mjs)
//
// Keycloak's `nanite-web` client accepts only http://localhost:5173 as its
// redirect URI and web origin. So that this worktree's app on :5206 can sign
// in without reconfiguring the shared Keycloak, the browser bridges the two:
// requests to Keycloak carry :5173 in `redirect_uri`,
// `post_logout_redirect_uri` and `Origin`, Keycloak's CORS answers are
// re-addressed to :5206, and a navigation to :5173 goes on to :5206. Nothing
// is changed in the app or in Keycloak.
//
// "Keycloak unreachable" is simulated in this browser only: every request to
// :8180 is aborted as a refused connection. The container keeps running.
import { chromium } from "playwright";

// Absolute: the script is fed on stdin from apps/web.
const dir = `${process.cwd().replace(/\/apps\/web$/u, "")}/.verification/feat-result-ports/b5-identity-result`;
const app = "http://localhost:5206";
const kc = "http://localhost:8180";
const allowed = "http://localhost:5173";
const sessionKey = `oidc.user:${kc}/realms/nanite:nanite-web`;
let failures = 0;

function check(step, ok, detail) {
  if (!ok) {
    failures += 1;
  }
  console.log(`${ok ? "OK  " : "FAIL"} ${step}: ${detail}`);
}

function toAllowed(text) {
  return text
    .replaceAll(encodeURIComponent(app), encodeURIComponent(allowed))
    .replaceAll(app, allowed);
}

// A route does not see the requests a server redirect starts, so the bridge
// fetches each request itself, follows no redirect, and re-addresses a
// `Location` that points at :5173.
async function bridge(route) {
  const request = route.request();
  const headers = { ...request.headers() };
  if (headers.origin !== undefined) {
    headers.origin = allowed;
  }
  const postData = request.postData();
  const response = await route.fetch({
    url: toAllowed(request.url()),
    headers,
    maxRedirects: 0,
    ...(postData === null ? {} : { postData: toAllowed(postData) }),
  });
  const answer = { ...response.headers() };
  if (answer["access-control-allow-origin"] !== undefined) {
    answer["access-control-allow-origin"] = app;
  }
  if (answer.location !== undefined) {
    answer.location = answer.location.replace(allowed, app);
  }
  await route.fulfill({ response, headers: answer });
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
await context.route(`${kc}/**`, bridge);
await context.route(`${allowed}/**`, (route) =>
  route.fulfill({
    status: 302,
    headers: { location: route.request().url().replace(allowed, app) },
  }),
);
const page = await context.newPage();
const account = page.getByRole("group", { name: "Account" });
// The Notes screen loads lazily: wait for it, not just the header.
const notesShown = () => page.getByRole("button", { name: "New note" }).waitFor();

// 1. Signed out at the start.
await page.goto(`${app}/notes`);
await account.getByRole("button", { name: "Sign in" }).waitFor();
await notesShown();
await page.screenshot({ path: `${dir}/01-signed-out.png` });
check(1, true, `${page.url()} shows Sign in`);

// 2. Sign in as alice on the real Keycloak.
await account.getByRole("button", { name: "Sign in" }).click();
await page.locator("#username").waitFor({ timeout: 15000 });
await page.locator("#username").fill("alice");
await page.locator("#password").fill("alice");
await page.locator("#kc-login").click();
await account.getByRole("button", { name: "Sign out" }).waitFor({ timeout: 15000 });
await account.getByText("alice").waitFor();
await notesShown();
await page.screenshot({ path: `${dir}/02-signed-in.png` });
check(2, page.url() === `${app}/notes`, `back on ${page.url()}, signed in as alice`);

// 3. Keycloak becomes unreachable. Reload so the OIDC client has no cached
// metadata and must reach Keycloak to sign out.
await context.unroute(`${kc}/**`);
const blocked = [];
await context.route(`${kc}/**`, (route) => {
  blocked.push(`${route.request().method()} ${route.request().url()}`);
  return route.abort("connectionrefused");
});
await page.reload();
await account.getByRole("button", { name: "Sign out" }).waitFor();
await account.getByText("alice").waitFor();
await notesShown();
await page.screenshot({ path: `${dir}/03-keycloak-down-still-signed-in.png` });
check(3, true, "after reload with Keycloak unreachable: still alice");

// 4. Sign out with Keycloak unreachable.
const before = blocked.length;
await account.getByRole("button", { name: "Sign out" }).click();
await account.getByRole("button", { name: "Sign in" }).waitFor({ timeout: 15000 });
// Give a late navigation or error the chance to show.
await page.waitForTimeout(1500);
await page.screenshot({ path: `${dir}/04-signed-out-keycloak-down.png` });
const stored = await page.evaluate((key) => sessionStorage.getItem(key), sessionKey);
const alerts = await page.getByRole("alert").count();
const signInEnabled = await account.getByRole("button", { name: "Sign in" }).isEnabled();
const aliceShown = await account.getByText("alice").count();
check(
  4,
  page.url() === `${app}/notes` &&
    stored === null &&
    alerts === 0 &&
    signInEnabled &&
    aliceShown === 0 &&
    blocked.length > before,
  `url ${page.url()}; Sign in enabled ${signInEnabled}; alice shown ${aliceShown}; alerts ${alerts}; stored session ${stored === null ? "cleared" : "STILL THERE"}; requests to Keycloak refused during sign-out: ${JSON.stringify(blocked.slice(before))}`,
);

const video = page.video();
await context.close();
await video?.saveAs(`${dir}/flow.webm`);
await video?.delete();
await browser.close();
console.log(failures === 0 ? "all steps OK" : `${failures} step(s) FAILED`);
process.exit(failures === 0 ? 0 : 1);
