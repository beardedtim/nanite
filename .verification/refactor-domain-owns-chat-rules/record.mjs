import { chromium } from "playwright";

// Absolute: the script runs from apps/web, not the repo root.
const dir = "/home/mothew/Projects/nanite/.verification/refactor-domain-owns-chat-rules";
const port = process.env.PORT ?? "5173";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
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

// 1
await message.fill("Hello there");
await message.press("Enter");
console.log("1. composer after send:", JSON.stringify(await message.inputValue()));
await replying.waitFor();
await replying.waitFor({ state: "detached", timeout: 15000 });
console.log("1. reply:", JSON.stringify(await replies.nth(0).innerText()));
await shot("01-sent-and-finished");

// 2
await message.fill(longMessage);
await message.press("Enter");
await page.waitForTimeout(1000);
await stop.click();
await replies.nth(1).getByText("Stopped").waitFor();
await send.waitFor();
console.log("2. stopped reply ends:", JSON.stringify((await replies.nth(1).innerText()).slice(-40)));
await shot("02-stopped");

// 3
const before3 = await fromUser.count();
await message.fill("   ");
await message.press("Enter");
await page.waitForTimeout(500);
console.log("3. user messages before/after:", before3, await fromUser.count(), "composer:", JSON.stringify(await message.inputValue()));

// 4
await message.fill(longMessage);
const before4 = await fromUser.count();
await message.press("Enter");
await message.fill("Second try");
await message.press("Enter");
await page.waitForTimeout(500);
console.log("4. user messages before/after:", before4, await fromUser.count(), "composer:", JSON.stringify(await message.inputValue()));
await shot("03-double-send");
await stop.click();
await send.waitFor();

// 5
await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Notes" }).click();
await page.getByRole("button", { name: "New note" }).click();
await page.getByRole("textbox", { name: "Title" }).fill("Shopping list");
await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Notes" }).click();
await page.getByText("Select a note").waitFor();
console.log("5. url:", page.url(), "listed:", await page.getByRole("button", { name: "Shopping list" }).count(), "alerts:", await page.getByRole("alert").count());
await shot("04-note-listed");

// 6
await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Assistant" }).click();
await replies.first().waitFor();
console.log("6. user messages kept:", await fromUser.count(), "page errors:", errors.length);

const video = page.video();
await context.close();
await video.saveAs(`${dir}/flow.webm`);
await video.delete();
await browser.close();
