import { chromium } from "playwright";

const dir = "/home/mothew/Projects/nanite/.worktrees/notes-pipe/.verification/refactor-domain-owns-chat-rules/notes-pipe";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto("http://localhost:5204/notes");
await page.getByRole("button", { name: "New note" }).click();
await page.getByRole("textbox", { name: "Title" }).fill("Shopping list");
await page.getByRole("button", { name: "Shopping list" }).waitFor();
await page.getByRole("link", { name: "Notes" }).click();
await page.waitForURL("http://localhost:5204/notes");
await page.getByRole("button", { name: "Shopping list" }).waitFor();
await page.waitForTimeout(1000);
await page.screenshot({ path: dir + "/01-note-listed.png" });
console.log("url=" + page.url());
console.log("alerts=" + (await page.getByRole("alert").count()));
console.log("pageerrors=" + errors.length);
await browser.close();
