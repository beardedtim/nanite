import { chromium } from "playwright";

// AssistantApi now reports failures as a `failed` chunk, and an abort ends
// the stream quietly. In the real web app (echo Assistant): a Message still
// gets a Reply, and Stop during a Reply ends it as Stopped.
// Run from apps/web, with the dev server up on PORT (5207):
//   cd apps/web && PORT=5207 node --input-type=module < <this file>
// Screenshots and the video go to OUT_DIR, else to this node's evidence folder
// in the b6 worktree.
const dir =
  process.env.OUT_DIR ??
  "/home/mothew/Projects/nanite/.worktrees/b6-assistant-result/.verification/feat-result-ports/b6-assistant-result";
const port = process.env.PORT ?? "5207";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();

await page.goto(`http://localhost:${port}/assistant`);
await page.getByText("Ask the Assistant anything.").waitFor();
const message = page.getByRole("textbox", { name: "Message" });
const log = page.getByRole("log", { name: "Conversation" });
const replies = log.getByRole("article", { name: "Assistant" });

// 1. A Message gets a Reply that finishes.
await message.fill("Hello from b6");
await message.press("Enter");
await replies.first().waitFor();
await page.getByRole("button", { name: "Send" }).waitFor();
await page.waitForFunction(
  () => !document.querySelector('[role="log"]').textContent.includes("▍"),
);
console.log(
  "reply: Assistant article =",
  JSON.stringify(await replies.first().textContent()),
);
await page.screenshot({ path: `${dir}/01-reply-finished.png` });

// 2. Stop during a long Reply: it ends as Stopped, keeping what it said.
const long = Array.from({ length: 80 }, (_, i) => `word${i + 1}`).join(" ");
await message.fill(long);
await message.press("Enter");
const stop = page.getByRole("button", { name: "Stop" });
await stop.waitFor();
// Past the Stop guard (500 ms) and the echo's start wait (300 ms), so the
// Reply is streaming when Stop is clicked.
await page.waitForTimeout(900);
const before = await replies.nth(1).textContent();
console.log("stop: Reply text when Stop is clicked =", JSON.stringify(before));
await page.screenshot({ path: `${dir}/02-streaming-before-stop.png` });
await stop.click();
await replies.nth(1).getByText("Stopped").waitFor();
await page.getByRole("button", { name: "Send" }).waitFor();
await page.waitForTimeout(500);
const after = await replies.nth(1).textContent();
console.log("stop: Reply text after Stop =", JSON.stringify(after));
console.log("stop: shows Stopped =", after.includes("Stopped"));
console.log("stop: has the last word =", after.includes("word80"));
console.log(
  "stop: any alert in the Conversation =",
  await log.getByRole("alert").count(),
);
await page.screenshot({ path: `${dir}/03-stopped.png` });

const video = page.video();
await context.close();
await video.saveAs(`${dir}/flow.webm`);
await video.delete();
await browser.close();
console.log("done");
