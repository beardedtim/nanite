// Drives the real Keycloak round trip on http://localhost:5173 (plan manual steps 2–7, as amended
// by deviations 3, 4/6 and 7), plus the Risk-note check (Back after signing in) and Back from
// Keycloak's login page. Records a video and screenshots, and writes what it saw to record.log.
//
// Needs: Keycloak healthy on :8180 with the nanite-web client, the database up (for pnpm dev:api),
// and the web dev server on :5173. Run from apps/web (where playwright resolves):
//   cd apps/web && node --input-type=module < ../../.verification/feat-web-auth/web-wiring/record.mjs
// It starts and stops `pnpm dev:api` itself (step 5), and stops then starts Keycloak (step 7).
import { execSync } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const root = execSync("git rev-parse --show-toplevel").toString().trim();
const dir = `${root}/.verification/feat-web-auth/web-wiring`;
const app = "http://localhost:5173";
const logFile = `${dir}/record.log`;
writeFileSync(logFile, "");
const log = (line) => {
  appendFileSync(logFile, `${line}\n`);
  process.stdout.write(`${line}\n`);
};
const sh = (command) =>
  execSync(command, { cwd: root, shell: "/bin/bash", stdio: "pipe" }).toString();
const userKey = "oidc.user:http://localhost:8180/realms/nanite:nanite-web";

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
// Notes how each page load arrived: a back/forward-cache restore fires pageshow with persisted.
await context.addInitScript(() => {
  window.addEventListener("pageshow", (event) => {
    window.__pageshows = [...(window.__pageshows ?? []), event.persisted];
  });
});
const page = await context.newPage();
const account = page.getByRole("group", { name: "Account" });
const shot = (name, target = page) => target.screenshot({ path: `${dir}/${name}.png` });
const headerHeight = (target = page) =>
  target.locator("header").evaluate((el) => el.getBoundingClientRect().height);
const pageshows = (target = page) => target.evaluate(() => window.__pageshows ?? []);
const navType = (target = page) =>
  target.evaluate(() => performance.getEntriesByType("navigation")[0]?.type);
const signInOnKeycloak = async (target = page) => {
  await target.locator("#username").fill("alice");
  await target.locator("#password").fill("alice");
  await target.locator("#kc-login").click();
};

// --- Step 2: signed out on /notes
await page.goto(`${app}/notes`);
await account.getByRole("button", { name: "Sign in" }).waitFor();
await page.getByRole("heading", { level: 1, name: "Notes" }).waitFor();
log(`step 2: /notes signed out; header height ${await headerHeight()}px`);
await shot("01-signed-out");

// --- Back from Keycloak's login page (deviation 7)
await account.getByRole("button", { name: "Sign in" }).click();
await page.locator("#username").waitFor();
log(`back-from-keycloak: at ${page.url().split("?")[0]}`);
await shot("02-keycloak-login");
await page.goBack();
await page.getByRole("heading", { level: 1, name: "Notes" }).waitFor();
await account.getByRole("button").first().waitFor();
log(
  `back-from-keycloak: url ${page.url()}; navigation type ${await navType()}; pageshow persisted ${JSON.stringify(await pageshows())}; header button "${await account.getByRole("button").first().textContent()}" enabled=${await account.getByRole("button").first().isEnabled()}; alerts ${await page.getByRole("alert").count()}`,
);
await shot("03-back-from-keycloak");

// --- Step 2 continued: sign in as alice. Hold the token request so the callback is seen working.
let releaseToken;
const tokenHeld = new Promise((resolve) => {
  releaseToken = resolve;
});
await page.route("**/protocol/openid-connect/token", async (route) => {
  await tokenHeld;
  await route.continue();
});
await account.getByRole("button", { name: "Sign in" }).click();
await page.locator("#username").waitFor();
await signInOnKeycloak();
await page.getByRole("status").filter({ hasText: "Signing in…" }).waitFor();
log(
  `step 3: callback working at ${page.url().replace(/code=[^&]+/, "code=…")}; header height ${await headerHeight()}px; Account groups ${await account.count()}`,
);
await shot("04-callback-signing-in");
releaseToken();

// --- Step 3: land on /notes as alice; Back does not return to the callback
await account.getByText("alice").waitFor();
await page.getByRole("heading", { level: 1, name: "Notes" }).waitFor();
await page.unroute("**/protocol/openid-connect/token");
log(`step 3: landed on ${page.url()}; header height ${await headerHeight()}px`);
await shot("05-signed-in-on-notes");

await page.goBack();
await page.waitForLoadState("load");
await page.waitForTimeout(3000);
log(
  `risk note (Back after signing in): url ${page.url()}; navigation type ${await navType().catch(() => "n/a")}; heading "${await page.getByRole("heading", { level: 1 }).first().textContent().catch(() => "none")}"; header "${await account.textContent().catch(() => "none")}"; alerts ${await page.getByRole("alert").count()}; stored User ${await page.evaluate((key) => sessionStorage.getItem(key) !== null, userKey).catch(() => "n/a")}`,
);
await shot("06-back-after-sign-in");
// Back once more, to see what the entry before it holds.
await page.goBack();
await page.waitForLoadState("load");
await page.waitForTimeout(3000);
log(
  `risk note (Back twice): url ${page.url()}; heading "${await page.getByRole("heading", { level: 1 }).first().textContent().catch(() => "none")}"; header "${await account.textContent().catch(() => "none")}"; alerts ${await page.getByRole("alert").count()}`,
);
await shot("07-back-twice-after-sign-in");

// --- Step 4: reload keeps the Session
await page.goto(`${app}/notes`);
await account.getByText("alice").waitFor();
await page.reload();
await account.getByText("alice").waitFor();
log(`step 4: after reload at ${page.url()}, header "${await account.textContent()}"`);
await shot("08-reloaded-still-signed-in");

// --- Step 4 (deviation 3): a new tab starts signed out; Sign in goes through SSO, no password
const tab = await context.newPage();
const tabAccount = tab.getByRole("group", { name: "Account" });
await tab.goto(`${app}/about`);
await tabAccount.getByRole("button", { name: "Sign in" }).waitFor();
log(`step 4: new tab at ${tab.url()} shows "${await tabAccount.textContent()}"`);
await shot("09-new-tab-signed-out", tab);
await tabAccount.getByRole("button", { name: "Sign in" }).click();
await tabAccount.getByText("alice").waitFor();
await tab.getByRole("heading", { level: 1, name: "About" }).waitFor();
log(`step 4: new tab signed in through SSO, landed on ${tab.url()} (no password page shown)`);
await shot("10-new-tab-signed-in-by-sso", tab);
await tab.close();

// --- Step 5: the access token works on the API
const token = await page.evaluate(
  (key) => JSON.parse(sessionStorage.getItem(key)).access_token,
  userKey,
);
sh(
  `setsid pnpm dev:api > ${dir}/dev-api.log 2>&1 < /dev/null & echo $! > ${dir}/.api.pid; timeout 60 bash -c 'until curl -s -o /dev/null localhost:8787/notes; do sleep 1; done'`,
);
const hello = sh(
  `curl -s -i -H "Authorization: Bearer ${token}" localhost:8787/v0/hello | grep -E '^HTTP|^\\{'`,
);
const noToken = sh(`curl -s -i localhost:8787/v0/hello | grep -E '^HTTP|^\\{'`);
const segment = token.split(".")[1];
const sub = JSON.parse(Buffer.from(segment, "base64url").toString()).sub;
log(`step 5: token sub ${sub}\nstep 5: with token:\n${hello}step 5: without token:\n${noToken}`);
sh(
  `PID=$(cat ${dir}/.api.pid); kill -- -$PID; timeout 30 bash -c "while kill -0 $PID 2>/dev/null; do sleep 1; done"; rm ${dir}/.api.pid; curl -s -o /dev/null localhost:8787/notes && echo still-up || echo api-stopped`,
);
log(`step 5: API stopped: ${sh("curl -s -o /dev/null localhost:8787/notes && echo no || echo yes").trim()}`);

// --- Step 6: Sign out goes to Keycloak and back to /; Sign in then asks for the password
await account.getByRole("button", { name: "Sign out" }).click();
await page.waitForURL(`${app}/`);
await account.getByRole("button", { name: "Sign in" }).waitFor();
log(
  `step 6: after Sign out at ${page.url()}, header "${await account.textContent()}", stored User ${await page.evaluate((key) => sessionStorage.getItem(key) !== null, userKey)}`,
);
await shot("11-signed-out-back-home");
await account.getByRole("button", { name: "Sign in" }).click();
await page.locator("#password").waitFor();
log(`step 6: Sign in again shows Keycloak's password page at ${page.url().split("?")[0]}`);
await shot("12-password-asked-again");
await signInOnKeycloak();
await account.getByText("alice").waitFor();
log(`step 6: signed in again at ${page.url()}`);

// --- Step 7 (deviations 4/6): stop Keycloak, reload, Sign out
sh("docker compose -f services/api/compose.yaml stop keycloak");
log("step 7: Keycloak stopped");
await page.reload();
await account.getByText("alice").waitFor();
await shot("13-keycloak-down-reloaded-signed-in");
await account.getByRole("button", { name: "Sign out" }).click();
await account.getByRole("button", { name: "Sign in" }).waitFor();
await page.waitForTimeout(1000);
const keys = await page.evaluate(() => Object.keys(sessionStorage));
log(
  `step 7: after Sign out with Keycloak down: url ${page.url()}, header "${await account.textContent()}", alerts ${await page.getByRole("alert").count()}, sessionStorage keys ${JSON.stringify(keys)}`,
);
await shot("14-signed-out-with-keycloak-down");

const video = page.video();
await context.close();
await video.saveAs(`${dir}/flow.webm`);
await video.delete();
await browser.close();

sh("docker compose -f services/api/compose.yaml start keycloak");
sh(
  "timeout 180 bash -c 'until curl -s -o /dev/null -w %{http_code} http://localhost:8180/realms/nanite/.well-known/openid-configuration | grep -q 200; do sleep 2; done'",
);
log(`Keycloak started again: ${sh("docker compose -f services/api/compose.yaml ps keycloak --format '{{.Status}}'").trim()}`);
