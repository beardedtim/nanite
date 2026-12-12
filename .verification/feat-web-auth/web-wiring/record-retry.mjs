// Manual step 12: from the failed callback page, Sign in again and land on Home signed in.
// Run from apps/web with the dev server on :5173 and Keycloak healthy.
import { execSync } from "node:child_process";
import { chromium } from "playwright";

const root = execSync("git rev-parse --show-toplevel").toString().trim();
const dir = `${root}/.verification/feat-web-auth/web-wiring`;
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const account = page.getByRole("group", { name: "Account" });
await page.goto("http://localhost:5173/auth/callback?error=access_denied&state=unknown");
await page.getByRole("heading", { level: 1, name: "Signing in didn't work" }).waitFor();
process.stdout.write(`failure page: ${page.url()}; body "${await page.locator("main").textContent()}"; header "${await account.textContent()}"\n`);
await page.screenshot({ path: `${dir}/15-callback-failed.png` });
await account.getByRole("button", { name: "Sign in" }).click();
await page.locator("#username").waitFor();
await page.locator("#username").fill("alice");
await page.locator("#password").fill("alice");
await page.locator("#kc-login").click();
await account.getByText("alice").waitFor();
await page.getByRole("heading", { level: 1, name: "Home" }).waitFor();
process.stdout.write(`after signing in again: ${page.url()}; header "${await account.textContent()}"; main "${await page.locator("main").textContent()}"\n`);
await page.screenshot({ path: `${dir}/16-signed-in-again-from-failed-callback.png` });
// Leave Keycloak's session as found.
await account.getByRole("button", { name: "Sign out" }).click();
await page.waitForURL("http://localhost:5173/");
await account.getByRole("button", { name: "Sign in" }).waitFor();
const video = page.video();
await context.close();
await video.saveAs(`${dir}/retry-from-failed-callback.webm`);
await video.delete();
await browser.close();
