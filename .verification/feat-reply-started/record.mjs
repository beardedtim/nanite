import { chromium } from "playwright";

// The whole change, in the real web app on the feature branch.
// Run from apps/web, with the dev server up on PORT:
//   cd apps/web && PORT=5173 node --input-type=module < <this file>
const dir = "/home/mothew/Projects/nanite/.verification/feat-reply-started";
const port = process.env.PORT ?? "5173";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();

await page.goto(`http://localhost:${port}/assistant`);
await page.getByText("Ask the Assistant anything.").waitFor();
await page.screenshot({ path: `${dir}/01-before-send.png` });

// Log every text the status line shows, with the time since the last Send
// and whether the Transcript shows the streaming cursor at that moment.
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
      ms:
        window.sentAt === undefined
          ? null
          : Math.round(performance.now() - window.sentAt),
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

const message = page.getByRole("textbox", { name: "Message" });
const status = page.getByRole("status");
const send = async (text) => {
  await message.fill(text);
  await page.evaluate(() => {
    window.sentAt = performance.now();
  });
  await page.keyboard.press("Enter");
};

// 1. A Reply that waits, streams and finishes.
const words = Array.from({ length: 60 }, (_, i) => `word${i + 1}`).join(" ");
await send(words);
await status.filter({ hasText: "Dialing the Assistant…" }).waitFor();
await page.screenshot({ path: `${dir}/02-dialing.png` });
const cursorWhileDialing = await page.getByText("▍").count();

await status.filter({ hasText: "Assistant is replying…" }).waitFor();
await page.screenshot({ path: `${dir}/03-streaming.png` });

await page.getByRole("button", { name: "Send" }).waitFor();
await page.screenshot({ path: `${dir}/04-finished.png` });
console.log("cursors while dialing:", cursorWhileDialing);

// 2. Stop still works on a Streaming Reply: Stop about 700 ms after Send,
// past Stop's guard and the 300 ms pause before the echo starts.
const more = Array.from({ length: 60 }, (_, i) => `again${i + 1}`).join(" ");
await send(more);
await status.filter({ hasText: "Assistant is replying…" }).waitFor();
await page.waitForTimeout(400);
await page.getByRole("button", { name: "Stop" }).click();
await page.getByText("Stopped").waitFor();
await page.getByRole("button", { name: "Send" }).waitFor();
await page.screenshot({ path: `${dir}/05-stopped-while-streaming.png` });
const lastReply = page.getByRole("article", { name: "Assistant" }).last();
const stoppedText = await lastReply.textContent();
console.log(
  "stopped Reply kept words:",
  (stoppedText.match(/again\d+/g) ?? []).length,
  "of 60",
);

console.log(
  "status texts seen:",
  JSON.stringify(await page.evaluate(() => window.statusSeen)),
);

const video = page.video();
await context.close();
await video.saveAs(`${dir}/flow.webm`);
await video.delete();
await browser.close();
