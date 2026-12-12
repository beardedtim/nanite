import type { Message } from "@nanite/use-cases";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import {
  type ChatCall,
  chatWith,
  fromAssistant,
  fromUser,
  longConversation,
} from "./testChat";

const earlier = longConversation();
const firstQuestion = "Question 0";
/** How far the Reply has got by the end of each test, and halfway there. */
const later = 8;
const halfway = 4;
/** Small scrolls, as a trackpad or an arrow key makes them, in pixels. */
const smallStepPx = 10;
const smallSteps = 12;

/** A Reply in progress that has said `paragraphs` paragraphs so far. */
function replySoFar(paragraphs: number): Message {
  const text = Array.from(
    { length: paragraphs },
    (_, index) => `Paragraph ${index + 1}`,
  ).join("\n\n");
  return fromAssistant("reply", text, {
    state: "replying",
    phase: "streaming",
  });
}

/** Waits until the browser has handled the scroll events it has queued. */
function nextFrames() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
}

async function renderReplying() {
  const calls: ChatCall[] = [];
  const view = (paragraphs: number, extra: Message[] = []) =>
    chatWith(calls, {
      messages: [...earlier, replySoFar(paragraphs), ...extra],
      status: "replying",
    });
  const screen = await render(view(1));
  return { calls, screen, view };
}

describe("Chat scrolling", () => {
  it("opens at the newest Message, with the Composer in view", async () => {
    const { screen } = await renderReplying();

    await expect.element(screen.getByText("Paragraph 1")).toBeInViewport();
    await expect
      .element(screen.getByRole("textbox", { name: "Message" }))
      .toBeInViewport();
    await expect.element(screen.getByText(firstQuestion)).not.toBeInViewport();
  });

  it("follows a Reply as it streams in", async () => {
    const { screen, view } = await renderReplying();

    // Straight away, before the browser has reported its first scroll: a
    // fast Reply grows before Chat has heard where it scrolled to.
    await screen.rerender(view(halfway));
    await screen.rerender(view(later));

    await expect
      .element(screen.getByText(`Paragraph ${later}`))
      .toBeInViewport();
    await expect
      .element(screen.getByRole("textbox", { name: "Message" }))
      .toBeInViewport();
  });

  it("stays where the User scrolled up to while a Reply streams in", async () => {
    const { screen, view } = await renderReplying();
    await expect.element(screen.getByText("Paragraph 1")).toBeInViewport();

    screen.getByText(firstQuestion).element().scrollIntoView();
    await nextFrames();
    await screen.rerender(view(later));
    await nextFrames();

    await expect.element(screen.getByText(firstQuestion)).toBeInViewport();
    await expect
      .element(screen.getByText(`Paragraph ${later}`))
      .not.toBeInViewport();
  });

  it("follows again once the User scrolls back down", async () => {
    const { screen, view } = await renderReplying();
    await expect.element(screen.getByText("Paragraph 1")).toBeInViewport();

    screen.getByText(firstQuestion).element().scrollIntoView();
    await nextFrames();
    screen.getByText("Paragraph 1").element().scrollIntoView();
    await nextFrames();
    await screen.rerender(view(later));

    await expect
      .element(screen.getByText(`Paragraph ${later}`))
      .toBeInViewport();
  });

  it("shows the User's new Message after they send it from higher up", async () => {
    const calls: ChatCall[] = [];
    const idle = (extra: Message[] = []) =>
      chatWith(calls, { messages: [...earlier, ...extra] });
    const screen = await render(idle());
    await expect
      .element(screen.getByText(`Answer ${earlier.length - 1}`))
      .toBeInViewport();

    screen.getByText(firstQuestion).element().scrollIntoView();
    await nextFrames();
    await screen.getByRole("textbox", { name: "Message" }).fill("One more");
    await screen.getByRole("button", { name: "Send" }).click();
    await screen.rerender(idle([fromUser("new", "One more thing")]));

    expect(calls).toStrictEqual([["send", "One more"]]);
    await expect.element(screen.getByText("One more thing")).toBeInViewport();
  });
  it("stays where the User scrolls up to in small steps while a Reply streams in", async () => {
    const { screen, view } = await renderReplying();
    await expect.element(screen.getByText("Paragraph 1")).toBeInViewport();
    const messages = screen.getByRole("group", { name: "Messages" }).element();

    // One step at a time: each scroll and growth settles before the next.
    async function scrollUpWhileGrowing(step: number): Promise<void> {
      if (step > smallSteps) {
        return;
      }
      messages.scrollTop -= smallStepPx;
      await nextFrames();
      await screen.rerender(view(1 + step));
      await nextFrames();
      return scrollUpWhileGrowing(step + 1);
    }
    await scrollUpWhileGrowing(1);

    await expect
      .element(screen.getByText(`Paragraph ${1 + smallSteps}`))
      .not.toBeInViewport();
  });

  it("lets keyboard Users reach the Messages and scroll back through them", async () => {
    const { screen, view } = await renderReplying();
    await expect.element(screen.getByText("Paragraph 1")).toBeInViewport();
    const messages = screen.getByRole("group", { name: "Messages" });

    await userEvent.tab();
    await expect.element(messages).toHaveFocus();
    // Chromium focuses any scroller; other browsers (WebKit) need tabindex.
    await expect.element(messages).toHaveAttribute("tabindex", "0");
    const bottom = messages.element().scrollTop;
    await userEvent.keyboard("{PageUp}");
    await expect.poll(() => messages.element().scrollTop).toBeLessThan(bottom);
    await nextFrames();
    await screen.rerender(view(later));

    await expect
      .element(screen.getByText(`Paragraph ${later}`))
      .not.toBeInViewport();
  });
});
