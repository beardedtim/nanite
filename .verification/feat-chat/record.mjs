// biome-ignore lint/correctness/noUndeclaredDependencies: run from apps/web, which depends on playwright (RECORDING.md).
import { chromium } from "playwright";

// Absolute: the script runs from a package directory, not the repo root.
const dir = "/home/mothew/Projects/nanite/.verification/feat-chat";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
/** Longer than Stop's guard against a double-click on Send (400 ms). */
const pastStopGuardMs = 600;
const shot = (name) => page.screenshot({ path: `${dir}/${name}.png` });

const nav = page.getByRole("navigation", { name: "Primary" });
const message = page.getByRole("textbox", { name: "Message" });
const send = page.getByRole("button", { name: "Send" });
const stop = page.getByRole("button", { name: "Stop" });
const replying = page.getByRole("status").getByText("Assistant is replying…");
const replies = page
  .getByRole("log", { name: "Conversation" })
  .getByRole("article", { name: "Assistant" });

// 1. Open the Assistant from the navigation.
await page.goto("http://localhost:5173/");
await nav.getByRole("link", { name: "Assistant" }).click();
await page.getByRole("heading", { level: 1, name: "Assistant" }).waitFor();
await page.getByText("Ask the Assistant anything.").waitFor();
await shot("01-assistant-empty");

// 2. Send Markdown with Enter; catch it mid-stream, then finished.
await message.fill(
  [
    "# Shopping list",
    "",
    "- milk",
    "- **eggs** and `flour`",
    "- see [the recipe](https://example.com/recipe) for more",
  ].join("\n"),
);
await message.press("Enter");
await replying.waitFor();
await replies.first().getByText("milk").waitFor();
await shot("02-markdown-streaming");
await replying.waitFor({ state: "hidden" });
await send.waitFor();
await shot("03-markdown-finished");

// 3. Send a long Message with the button, then Stop part way.
const words = Array.from({ length: 150 }, (_, index) => `word${index + 1}`);
await message.fill(`A long one: ${words.join(" ")}`);
await send.click();
await replies.nth(1).getByText("word10", { exact: false }).waitFor();
await page.waitForTimeout(pastStopGuardMs);
await stop.click();
await replies.nth(1).getByText("Stopped").waitFor();
await shot("04-stopped");

// 4. Leave for Notes and come back: the Conversation is still there.
await nav.getByRole("link", { name: "Notes" }).click();
await page.getByRole("heading", { level: 1, name: "Notes" }).waitFor();
await shot("05-on-notes");
await nav.getByRole("link", { name: "Assistant" }).click();
await replies.nth(1).getByText("Stopped").waitFor();
await shot("06-conversation-kept");

// 5. A very short window (800x300): the page scrolls rather than squeezing
// the Messages to nothing. Not part of the video.
const short = await browser.newPage({ viewport: { width: 800, height: 300 } });
await short.goto("http://localhost:5173/assistant");
await short.getByRole("textbox", { name: "Message" }).fill("Hello there");
await short.getByRole("button", { name: "Send" }).click();
await short
  .getByRole("article", { name: "Assistant" })
  .getByText("Hello there")
  .waitFor();
await short.getByRole("status").getByText("Assistant is replying…").waitFor({
  state: "hidden",
});
await short.screenshot({ path: `${dir}/07-short-window.png` });
await short.screenshot({
  path: `${dir}/08-short-window-full-page.png`,
  fullPage: true,
});
await short.close();

const video = page.video();
await context.close(); // the video is written on close
await video.saveAs(`${dir}/flow.webm`);
await video.delete(); // drop Playwright's hash-named copy
await browser.close();
