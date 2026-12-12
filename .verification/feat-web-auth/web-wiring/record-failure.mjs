// Opens the callback with an error and an unknown state, as Keycloak would send back a refusal,
// and screenshots the failure. Run from apps/web with the dev server on :5173.
import { execSync } from "node:child_process";
import { chromium } from "playwright";

const root = execSync("git rev-parse --show-toplevel").toString().trim();
const dir = `${root}/.verification/feat-web-auth/web-wiring`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://localhost:5173/auth/callback?error=access_denied&error_description=nope&state=unknown");
await page.getByRole("heading", { level: 1, name: "Signing in didn't work" }).waitFor();
process.stdout.write(`url ${page.url()}; alert "${await page.getByRole("alert").textContent()}"; link "${await page.getByRole("link", { name: "Go to Home" }).getAttribute("href")}"\n`);
await page.screenshot({ path: `${dir}/15-callback-failed.png` });
await page.getByRole("link", { name: "Go to Home" }).click();
await page.getByRole("heading", { level: 1, name: "Home" }).waitFor();
process.stdout.write(`after link: ${page.url()}; header "${await page.getByRole("group", { name: "Account" }).textContent()}"\n`);
await browser.close();
