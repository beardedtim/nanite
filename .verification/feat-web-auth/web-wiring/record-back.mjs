// Looks closely at two Back presses against the real Keycloak, on whatever serves
// http://localhost:5173 (the dev server, or `vite preview` of a build):
//  A. Back from Keycloak's login page, after clicking Sign in: is the app restored from the
//     back/forward cache, and does the header return to "Sign in"?
//  B. Back right after signing in and landing on /notes (the plan's Risk note): which URLs does
//     the tab pass through, and does "Signing in didn't work" ever show?
// Usage (from apps/web): LABEL=dev node --input-type=module < <this file>
// Playwright launches Chromium with --disable-back-forward-cache; BFCACHE=1 drops that flag, so
// Back can restore the page from the cache as a person's Chrome would.
import { execSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { chromium } from "playwright";

const label = process.env.LABEL ?? "dev";
const root = execSync("git rev-parse --show-toplevel").toString().trim();
const dir = `${root}/.verification/feat-web-auth/web-wiring`;
const app = "http://localhost:5173";
const logFile = `${dir}/record-back-${label}.log`;
const log = (line) => {
  appendFileSync(logFile, `${line}\n`);
  process.stdout.write(`${line}\n`);
};

const browser = await chromium.launch(
  process.env.BFCACHE === "1"
    ? { ignoreDefaultArgs: ["--disable-back-forward-cache"] }
    : {},
);
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
await context.addInitScript(() => {
  // Each page load: whether pageshow came from the back/forward cache.
  window.addEventListener("pageshow", (event) => {
    window.__pageshows = [...(window.__pageshows ?? []), event.persisted];
  });
  // Remember, across this page load, if the failure heading ever appeared.
  new MutationObserver(() => {
    if (document.body?.textContent?.includes("Signing in didn't work")) {
      sessionStorage.setItem("probe.sawFailure", location.href.split("?")[0]);
    }
  }).observe(document, { childList: true, subtree: true, characterData: true });
});
const page = await context.newPage();
const navigated = [];
page.on("framenavigated", (frame) => {
  if (frame === page.mainFrame()) {
    navigated.push(frame.url().replace(/code=[^&]+/, "code=…").replace(/state=[^&]+/, "state=…"));
  }
});
const account = page.getByRole("group", { name: "Account" });
const shot = (name) => page.screenshot({ path: `${dir}/back-${label}-${name}.png` });
const describe = async () => {
  const nav = await page.evaluate(() => {
    const entry = performance.getEntriesByType("navigation")[0];
    return {
      type: entry?.type,
      notRestoredReasons: entry?.notRestoredReasons
        ? JSON.stringify(entry.notRestoredReasons.reasons ?? entry.notRestoredReasons)
        : "n/a",
      pageshows: window.__pageshows ?? [],
    };
  });
  return `url ${page.url()}; navigation ${nav.type}; pageshow persisted ${JSON.stringify(nav.pageshows)}; notRestoredReasons ${nav.notRestoredReasons}; header "${await account.textContent().catch(() => "none")}"; alerts ${await page.getByRole("alert").count()}`;
};

// A. Back from Keycloak's login page
await page.goto(`${app}/notes`);
await account.getByRole("button", { name: "Sign in" }).waitFor();
await account.getByRole("button", { name: "Sign in" }).click();
await page.locator("#username").waitFor();
await page.goBack();
await account.getByRole("button").first().waitFor();
await page.waitForTimeout(1000);
log(`[${label}] A. Back from Keycloak's login page: ${await describe()}`);
await shot("A-back-from-keycloak");

// B. Sign in, land on /notes, then Back
await account.getByRole("button", { name: "Sign in" }).click();
await page.locator("#username").waitFor();
await page.locator("#username").fill("alice");
await page.locator("#password").fill("alice");
await page.locator("#kc-login").click();
await account.getByText("alice").waitFor();
await page.getByRole("heading", { level: 1, name: "Notes" }).waitFor();
log(`[${label}] B. signed in: ${page.url()}`);
navigated.length = 0;
await page.goBack();
await page.waitForTimeout(4000);
const sawFailure = await page.evaluate(() => sessionStorage.getItem("probe.sawFailure"));
log(`[${label}] B. Back after signing in passed through: ${navigated.join(" -> ")}`);
log(`[${label}] B. ended: ${await describe()}; heading "${await page.getByRole("heading", { level: 1 }).first().textContent().catch(() => "none")}"; failure text seen during it: ${sawFailure ?? "no"}`);
await shot("B-back-after-sign-in");

// Leave Keycloak's session as we found it: sign out.
await account.getByRole("button", { name: "Sign out" }).click();
await page.waitForURL(`${app}/`);
await account.getByRole("button", { name: "Sign in" }).waitFor();

const video = page.video();
await context.close();
await video.saveAs(`${dir}/back-${label}.webm`);
await video.delete();
await browser.close();
