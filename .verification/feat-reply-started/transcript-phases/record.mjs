import { chromium } from "playwright";

// Run from apps/web: cd apps/web && node --input-type=module < <this file>
const dir = "/home/mothew/Projects/nanite/.worktrees/transcript-phases/.verification/feat-reply-started/transcript-phases";
const port = process.env.PORT ?? "5201";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();

await page.goto(`http://localhost:${port}/assistant`);
await page.getByText("Ask the Assistant anything.").waitFor();
await page.screenshot({ path: `${dir}/01-before-send.png` });

// Record every text the status line shows, in order.
await page.evaluate(() => {
  const status = document.querySelector('[role="status"]');
  window.statusSeen = [status.textContent];
  new MutationObserver(() => window.statusSeen.push(status.textContent)).observe(
    status,
    { childList: true, characterData: true, subtree: true },
  );
});

const words = Array.from({ length: 60 }, (_, i) => `word${i + 1}`).join(" ");
await page.getByRole("textbox", { name: "Message" }).fill(words);
await page.keyboard.press("Enter");

const status = page.getByRole("status");
await status.filter({ hasText: "Assistant is replying…" }).waitFor();
await page.screenshot({ path: `${dir}/02-streaming.png` });

await page.getByRole("button", { name: "Send" }).waitFor();
await page.screenshot({ path: `${dir}/03-finished.png` });

console.log("status texts seen:", JSON.stringify(await page.evaluate(() => window.statusSeen)));

const video = page.video();
await context.close();
await video.saveAs(`${dir}/flow.webm`);
await video.delete();
await browser.close();
