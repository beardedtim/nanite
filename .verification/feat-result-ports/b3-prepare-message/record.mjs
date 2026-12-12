import { chromium } from "playwright";

// prepareMessage now returns a Result: the real web app still sends a
// Message, and still Refuses a blank one.
// Run from apps/web, with the dev server up on PORT (5204):
//   cd apps/web && PORT=5204 node --input-type=module < <this file>
const dir = "/home/mothew/Projects/nanite/.worktrees/b3-prepare-message/.verification/feat-result-ports/b3-prepare-message";
const port = process.env.PORT ?? "5204";
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  recordVideo: { dir, size: { width: 1280, height: 720 } },
});
const page = await context.newPage();

await page.goto(`http://localhost:${port}/assistant`);
await page.getByText("Ask the Assistant anything.").waitFor();
const message = page.getByRole("textbox", { name: "Message" });
const sendButton = page.getByRole("button", { name: "Send" });
const log = page.getByRole("log", { name: "Conversation" });
await page.screenshot({ path: `${dir}/01-empty.png` });

// 1. A blank Message is Refused: Enter and Send both leave it unsent.
await message.fill("   \n  ");
await message.press("Enter");
await sendButton.click({ force: true });
await page.waitForTimeout(500);
const afterBlank = await log.getByRole("article").count();
const draftAfterBlank = await message.inputValue();
const emptyStill = await page.getByText("Ask the Assistant anything.").isVisible();
console.log("blank: articles in the Conversation =", afterBlank);
console.log("blank: empty-state text still shown =", emptyStill);
console.log("blank: Send aria-disabled =", await sendButton.getAttribute("aria-disabled"), "disabled =", await sendButton.isDisabled());
console.log("blank: draft kept =", JSON.stringify(draftAfterBlank));
await page.screenshot({ path: `${dir}/02-blank-refused.png` });

// 2. A real Message is sent, and the echo Assistant's Reply finishes.
await message.fill("Hello from b3");
await message.press("Enter");
await log.getByRole("article", { name: "User" }).waitFor();
await page.getByRole("button", { name: "Send" }).waitFor();
// The Reply has finished once its streaming cursor is gone.
await log.getByRole("article", { name: "Assistant" }).waitFor();
await page.waitForFunction(
  () => !document.querySelector('[role="log"]').textContent.includes("▍"),
);
console.log("sent: User article =", JSON.stringify(await log.getByRole("article", { name: "User" }).textContent()));
console.log("sent: Assistant article =", JSON.stringify(await log.getByRole("article", { name: "Assistant" }).textContent()));
console.log("sent: draft cleared =", (await message.inputValue()) === "");
await page.screenshot({ path: `${dir}/03-sent-and-replied.png` });

const video = page.video();
await context.close();
await video.saveAs(`${dir}/flow.webm`);
await video.delete();
await browser.close();
console.log("done");
