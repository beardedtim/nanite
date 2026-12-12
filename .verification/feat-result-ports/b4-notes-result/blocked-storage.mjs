// Drives the real web app (dev server on PORT, default 5205) with
// localStorage blocked, then unblocked. Run from apps/web, so `playwright`
// resolves:
//   cd apps/web && PORT=5205 node --input-type=module < <abs path>/blocked-storage.mjs
//
// While the cookie `block-local-storage=1` is set, every Storage call on
// window.localStorage throws a SecurityError, as when the browser blocks site
// data. sessionStorage (used by sign-in) is left alone, so only notes storage
// fails.
import { chromium } from "playwright";

const port = process.env.PORT ?? "5205";
const origin = `http://localhost:${port}`;
// Absolute: the script is fed on stdin from apps/web. Override with EVIDENCE.
const dir =
  process.env.EVIDENCE ??
  "/home/mothew/Projects/nanite/.worktrees/b4-notes-result/.verification/feat-result-ports/b4-notes-result";

function blockLocalStorage() {
  const blocked = () => document.cookie.includes("block-local-storage=1");
  const local = window.localStorage;
  const insecure = () =>
    new DOMException("The operation is insecure.", "SecurityError");
  for (const name of ["getItem", "setItem", "removeItem", "key", "clear"]) {
    const original = Storage.prototype[name];
    Storage.prototype[name] = function (...args) {
      if (this === local && blocked()) {
        throw insecure();
      }
      return original.apply(this, args);
    };
  }
  const length = Object.getOwnPropertyDescriptor(Storage.prototype, "length");
  Object.defineProperty(Storage.prototype, "length", {
    configurable: true,
    get() {
      if (this === local && blocked()) {
        throw insecure();
      }
      return length.get.call(this);
    },
  });
}

const log = (line) => console.log(line);
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
await context.addInitScript(blockLocalStorage);
const page = await context.newPage();

const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(String(error)));

// 1. Blocked: loading the notes fails, and says so.
await context.addCookies([
  { name: "block-local-storage", value: "1", url: origin },
]);
await page.goto(`${origin}/notes`);
const alert = page.getByRole("alert");
await alert.filter({ hasText: "Could not load your notes." }).waitFor();
log(`blocked: alert reads "${(await alert.textContent())?.trim()}"`);
const probe = await page.evaluate(() => {
  try {
    localStorage.getItem("x");
    return "localStorage readable";
  } catch (error) {
    return `localStorage throws ${error.name}`;
  }
});
log(`blocked: ${probe}`);
// Nothing crashed: the shell and the notes screen are still there.
await page.getByRole("navigation", { name: "Primary" }).waitFor();
await page.getByRole("button", { name: "New note" }).waitFor();
log("blocked: Primary navigation and New note button still shown");
await page.screenshot({ path: `${dir}/01-blocked-could-not-load.png` });

// 2. Still blocked: New note loads again first, which fails the same way.
await page.getByRole("button", { name: "New note" }).click();
await page.waitForTimeout(500);
log(`blocked, after New note: url ${new URL(page.url()).pathname}`);
log(
  `blocked, after New note: alert reads "${(await alert.textContent())?.trim()}"`,
);
await page.screenshot({ path: `${dir}/02-blocked-new-note-refused.png` });

// 3. Unblocked: the notes load, and a new note saves.
await context.clearCookies();
await page.goto(`${origin}/notes`);
await page.getByText("No notes yet").waitFor();
log(`unblocked: alerts shown ${await page.getByRole("alert").count()}`);
await page.getByRole("button", { name: "New note" }).click();
await page.waitForURL(/\/notes\/.+/u);
await page.getByRole("textbox", { name: "Title" }).fill("Saved after unblocking");
await page
  .getByRole("status")
  .filter({ hasText: /^Saved$/u })
  .waitFor({ timeout: 5000 });
log(`unblocked: editor status "${await page.getByRole("status").textContent()}"`);
await page.screenshot({ path: `${dir}/03-unblocked-note-saved.png` });
const stored = await page.evaluate(() =>
  Object.keys(localStorage)
    .filter((key) => key.startsWith("nanite:notes:"))
    .map((key) => JSON.parse(localStorage.getItem(key) ?? "{}").note?.title),
);
log(`unblocked: titles in localStorage ${JSON.stringify(stored)}`);

// 4. A reload reads it back from localStorage.
await page.goto(`${origin}/notes`);
await page.getByRole("button", { name: "Saved after unblocking" }).waitFor();
log("unblocked: after reload the list shows 'Saved after unblocking'");
await page.screenshot({ path: `${dir}/04-unblocked-reloaded.png` });

log(`page errors: ${JSON.stringify(pageErrors)}`);

const video = page.video();
await context.close();
await video.saveAs(`${dir}/blocked-storage.webm`);
await video.delete();
await browser.close();
log(pageErrors.length === 0 ? "ALL OK" : "PAGE ERRORS SEEN");
