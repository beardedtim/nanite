// Orchestrator's own run of web-wiring MANUAL_TEST_STEPS 2–12 against the real Keycloak on :5173.
// Run from apps/web: node --input-type=module < <this file>. Needs the dev server on :5173 and
// Keycloak healthy. Step 8 starts/stops `pnpm dev:api`; step 10 stops/starts Keycloak.
import { execSync, spawn } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const root = execSync("git rev-parse --show-toplevel").toString().trim();
const dir = `${root}/.verification/feat-web-auth/web-wiring/orchestrator`;
const app = "http://localhost:5173";
const logFile = `${dir}/steps.log`;
writeFileSync(logFile, "");
let failures = 0;
const log = (l) => { appendFileSync(logFile, `${l}\n`); process.stdout.write(`${l}\n`); };
const check = (step, ok, what) => { if (!ok) failures++; log(`${ok ? "PASS" : "FAIL"} step ${step}: ${what}`); };
const sh = (c) => execSync(c, { cwd: root, shell: "/bin/bash", stdio: "pipe" }).toString();
const key = "oidc.user:http://localhost:8180/realms/nanite:nanite-web";

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
const page = await context.newPage();
const acct = (p = page) => p.getByRole("group", { name: "Account" });
const shot = (n, p = page) => p.screenshot({ path: `${dir}/${n}.png` });
const hh = (p = page) => p.locator("header").evaluate((e) => Math.round(e.getBoundingClientRect().height));
const kcLogin = async (p = page) => { await p.locator("#username").fill("alice"); await p.locator("#password").fill("alice"); await p.locator("#kc-login").click(); };
const signedInAsAlice = async (p = page) => { await acct(p).getByRole("button", { name: "Sign out" }).waitFor({ timeout: 15000 }); return (await acct(p).getByText("alice").count()) === 1; };

// Step 2
await page.goto(`${app}/notes`);
const h0 = await hh();
await acct().getByRole("button", { name: "Sign in" }).waitFor();
check(2, (await hh()) === h0, `Sign in shown on /notes; header ${h0}px before and ${await hh()}px after`);
await shot("s02-signed-out");

// Step 3
await acct().getByRole("button", { name: "Sign in" }).click();
await page.locator("#username").waitFor();
await shot("s03a-keycloak");
await page.goBack();
const btn3 = acct().getByRole("button", { name: "Sign in" });
await btn3.waitFor();
check(3, page.url() === `${app}/notes` && (await btn3.isEnabled()) && (await page.getByRole("alert").count()) === 0, `back on ${page.url()}, Sign in enabled, no alert`);
await shot("s03b-back-from-keycloak");

// Step 4
await page.goto(`${app}/notes?x=1`);
await acct().getByRole("button", { name: "Sign in" }).click();
await page.locator("#username").waitFor();
await kcLogin();
const ok4 = await signedInAsAlice();
await page.waitForURL(`${app}/notes?x=1`);
check(4, ok4 && page.url() === `${app}/notes?x=1`, `landed on ${page.url()} as alice`);
await shot("s04-signed-in-on-notes");

// Step 5
await page.goBack();
await page.waitForTimeout(3000);
const ok5 = !page.url().includes("/auth/callback") && (await page.getByRole("alert").count()) === 0 && (await signedInAsAlice());
check(5, ok5 && page.url() === `${app}/`, `after Back: ${page.url()}, signed in, no alert`);
await shot("s05a-back-after-sign-in");
await page.goBack();
await page.waitForTimeout(1500);
check(5, page.url().startsWith(`${app}/notes`), `second Back: ${page.url()}`);

// Step 6
await page.goto(`${app}/notes`);
await page.reload();
check(6, await signedInAsAlice(), "still alice after reload");
await shot("s06-reloaded");

// Step 7
const tab = await context.newPage();
await tab.goto(`${app}/about`);
await acct(tab).getByRole("button", { name: "Sign in" }).waitFor();
await shot("s07a-new-tab-signed-out", tab);
await acct(tab).getByRole("button", { name: "Sign in" }).click();
const ok7 = await signedInAsAlice(tab);
check(7, ok7 && tab.url() === `${app}/about` && (await tab.locator("#password").count()) === 0, `new tab: Sign in, then back on ${tab.url()} as alice with no password asked`);
await shot("s07b-new-tab-sso", tab);
await tab.close();

// Step 8
const token = await page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)).access_token, key);
const api = spawn("pnpm", ["dev:api"], { cwd: root, detached: true, stdio: ["ignore", "pipe", "pipe"] });
let apiOut = ""; api.stdout.on("data", (d) => { apiOut += d; }); api.stderr.on("data", (d) => { apiOut += d; });
sh(`timeout 60 bash -c 'until curl -s -o /dev/null localhost:8787/; do sleep 1; done'`);
const withToken = sh(`curl -s -i -H "Authorization: Bearer ${token}" localhost:8787/v0/hello`);
const without = sh(`curl -s -o /dev/null -w '%{http_code}' localhost:8787/v0/hello`);
const sub = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).sub;
check(8, withToken.startsWith("HTTP/1.1 200") && withToken.includes(`"userId":"${sub}"`) && without === "401", `with token: ${withToken.split("\n")[0].trim()} body ${withToken.split("\r\n\r\n")[1]}; without: ${without}`);
process.kill(-api.pid, "SIGTERM");
writeFileSync(`${dir}/dev-api.log`, apiOut);

// Step 9
await acct().getByRole("button", { name: "Sign out" }).click();
await acct().getByRole("button", { name: "Sign in" }).waitFor({ timeout: 15000 });
check(9, page.url() === `${app}/`, `after Sign out: ${page.url()} shows Sign in`);
await shot("s09a-signed-out");
await acct().getByRole("button", { name: "Sign in" }).click();
await page.locator("#password").waitFor();
check(9, true, "Keycloak asks for the password again");
await shot("s09b-password-asked");
await kcLogin();
check(9, await signedInAsAlice(), "signed in again");

// Step 10
sh("docker compose -f services/api/compose.yaml stop keycloak");
await page.reload();
const ok10a = await signedInAsAlice();
await shot("s10a-keycloak-down-reloaded");
await acct().getByRole("button", { name: "Sign out" }).click();
await acct().getByRole("button", { name: "Sign in" }).waitFor({ timeout: 15000 });
const keys = await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("oidc.user:")));
check(10, ok10a && (await page.getByRole("alert").count()) === 0 && keys.length === 0, `reload kept alice; after Sign out: Sign in, no alert, oidc.user keys ${JSON.stringify(keys)}`);
await shot("s10b-signed-out-keycloak-down");

// Step 11
sh("docker compose -f services/api/compose.yaml start keycloak");
sh(`timeout 120 bash -c 'until docker compose -f services/api/compose.yaml ps keycloak | grep -q healthy; do sleep 2; done'`);
await page.goto(`${app}/auth/callback?error=access_denied&state=unknown`);
await page.getByRole("heading", { level: 1, name: "Signing in didn't work" }).waitFor();
const ok11 = (await page.getByText("Use Sign in at the top of the page to try again.").count()) === 1
  && (await page.getByRole("link", { name: "Go to Home" }).getAttribute("href")) === "/"
  && (await acct().getByRole("alert").textContent()).includes("Signing in didn't work. Try again.")
  && (await acct().getByRole("button", { name: "Sign in" }).count()) === 1;
check(11, ok11, "failure heading, line, Go to Home link to /, header alert beside Sign in");
await shot("s11-callback-failed");

// Step 12
await acct().getByRole("button", { name: "Sign in" }).click();
// Keycloak may not ask: its SSO session from step 9 can outlive the app's sign-out in step 10.
await Promise.race([page.locator("#username").waitFor(), acct().getByRole("button", { name: "Sign out" }).waitFor()]);
const asked12 = (await page.locator("#username").count()) === 1;
if (asked12) await kcLogin();
log(`step 12: Keycloak asked for the password: ${asked12}`);
const ok12 = await signedInAsAlice();
await page.waitForURL(`${app}/`);
check(12, ok12 && page.url() === `${app}/`, `landed on ${page.url()} as alice`);
await shot("s12-signed-in-again");

const video = page.video();
await context.close();
await video.saveAs(`${dir}/orchestrator-flow.webm`);
await video.delete();
await browser.close();
log(failures === 0 ? "ALL PASS" : `${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
