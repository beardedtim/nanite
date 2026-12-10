// biome-ignore lint/correctness/noUndeclaredDependencies: run from apps/web, which depends on playwright (RECORDING.md).
import { chromium } from "playwright";

// Absolute: the script runs from a package directory, not the repo root.
const dir =
  "/home/mothew/Projects/nanite/.worktrees/prepare-message/.verification/refactor-domain-owns-chat-rules/prepare-message";
const port = process.env.PORT ?? "5203";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const shot = (name) => page.screenshot({ path: `${dir}/${name}.png` });
const longMessage = `A long one: ${Array.from({ length: 150 }, (_, i) => `word${i + 1}`).join(" ")}`;

const message = page.getByRole("textbox", { name: "Message" });
const stop = page.getByRole("button", { name: "Stop" });
const send = page.getByRole("button", { name: "Send" });
const replying = page.getByRole("status").getByText("Assistant is replying…");
const log = page.getByRole("log", { name: "Conversation" });
const fromUser = log.getByRole("article", { name: "User" });
const replies = log.getByRole("article", { name: "Assistant" });

await page.goto(`http://localhost:${port}/assistant`);
await page.getByText("Ask the Assistant anything.").waitFor();

// 1. Send a Message with Enter; the Reply echoes it and finishes.
await message.fill("Hello there");
await message.press("Enter");
console.log("1. composer after send:", JSON.stringify(await message.inputValue()));
await replying.waitFor();
await replying.waitFor({ state: "detached", timeout: 15000 });
console.log("1. reply:", JSON.stringify(await replies.nth(0).innerText()));
await shot("01-sent-and-finished");

// 2. Send a long Message, wait past 0.5 s, then Stop.
await message.fill(longMessage);
await message.press("Enter");
await page.waitForTimeout(1000);
await stop.click();
await replies.nth(1).getByText("Stopped").waitFor();
await send.waitFor();
console.log("2. stopped reply:", JSON.stringify((await replies.nth(1).innerText()).slice(-60)));
await shot("02-stopped");

// 3. Only spaces: nothing is sent, the spaces stay.
const before3 = await fromUser.count();
await message.fill("   ");
await message.press("Enter");
await page.waitForTimeout(500);
console.log("3. user messages before/after:", before3, await fromUser.count(), "composer:", JSON.stringify(await message.inputValue()));
await shot("03-blank-kept");

// 4. Send, then press Enter again at once with new text.
await message.fill(longMessage);
const before4 = await fromUser.count();
await message.press("Enter");
await message.fill("Second try");
await message.press("Enter");
await page.waitForTimeout(500);
console.log("4. user messages before/after:", before4, await fromUser.count(), "composer:", JSON.stringify(await message.inputValue()));
await shot("04-double-send");
await stop.click();

const video = page.video();
await context.close();
await video.saveAs(`${dir}/flow.webm`);
await video.delete();
await browser.close();
