import { chromium } from "playwright";

// Run from apps/web, with the dev server up on PORT:
//   cd apps/web && PORT=5202 node --input-type=module < <this file>
const dir =
  "/home/mothew/Projects/nanite/.worktrees/app-journeys/.verification/feat-reply-started/app-journeys";
const port = process.env.PORT ?? "5202";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();

await page.goto(`http://localhost:${port}/assistant`);
await page.getByText("Ask the Assistant anything.").waitFor();
await page.screenshot({ path: `${dir}/01-before-send.png` });

// Log every text the status line shows, with the time since Send and
// whether the Transcript shows the streaming cursor at that moment.
await page.evaluate(() => {
  const status = document.querySelector('[role="status"]');
  const log = document.querySelector('[role="log"]');
  window.statusSeen = [];
  const note = () => {
    const text = status.textContent;
    const last = window.statusSeen.at(-1);
    if (last?.text === text) return;
    window.statusSeen.push({
      text,
      ms: window.sentAt === undefined ? null : Math.round(performance.now() - window.sentAt),
      cursor: log.textContent.includes("▍"),
    });
  };
  note();
  new MutationObserver(note).observe(status, {
    childList: true,
    characterData: true,
    subtree: true,
  });
});

const words = Array.from({ length: 60 }, (_, i) => `word${i + 1}`).join(" ");
await page.getByRole("textbox", { name: "Message" }).fill(words);
await page.evaluate(() => {
  window.sentAt = performance.now();
});
await page.keyboard.press("Enter");

const status = page.getByRole("status");
await status.filter({ hasText: "Dialing the Assistant…" }).waitFor();
await page.screenshot({ path: `${dir}/02-dialing.png` });
const cursorWhileDialing = await page.getByText("▍").count();

await status.filter({ hasText: "Assistant is replying…" }).waitFor();
await page.screenshot({ path: `${dir}/03-streaming.png` });

await page.getByRole("button", { name: "Send" }).waitFor();
await page.screenshot({ path: `${dir}/04-finished.png` });

console.log("cursors while dialing:", cursorWhileDialing);
console.log(
  "status texts seen:",
  JSON.stringify(await page.evaluate(() => window.statusSeen)),
);

const video = page.video();
await context.close();
await video.saveAs(`${dir}/flow.webm`);
await video.delete();
await browser.close();
