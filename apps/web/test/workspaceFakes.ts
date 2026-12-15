import type { AssistantApi, ReplyChunk } from "@nanite/use-cases";
import { vi } from "vitest";
import type { Locator } from "vitest/browser";
import { renderApp } from "./renderApp";

// Test support for the Workspace journeys, not a test file.

/** What the Transcript says for a Feature Call this screen cannot carry out. */
export const notAvailable = "Not available here";

/** What a Launch of `query`'s card in the Transcript reads, from its start. */
export function opened(query: string): RegExp {
  return new RegExp(`Opened SearchQuery“${query}”`, "u");
}

/** The cards in `scope` of the Searches the Assistant opened, in order. */
export function launchCards(scope: Locator): Locator {
  return scope.getByRole("group", { name: "Opened Search", exact: true });
}

/** What a card says: each label and its value, in order, its groups' too. */
export function detailsOf(card: Locator): string[][] {
  // Home's preview of a card is hidden from assistive tech, as a picture.
  const hidden = { includeHidden: true } as const;
  const values = card.getByRole("definition", hidden).elements();
  return card
    .getByRole("term", hidden)
    .elements()
    .map((term, index) => [
      term.textContent ?? "",
      values[index]?.textContent ?? "",
    ]);
}

/** What Search says once all of a query's `total` Passages show. */
export function showingAll(total: number): string {
  return `Showing ${total} of ${total} passages`;
}

/**
 * Opens the app on `/assistant`, with what the Workspace journeys use. Pass
 * an Assistant scripted with `searchOrEchoScript` (or your own) and a Search
 * to check what reached it.
 */
export async function openAssistant(
  options: Parameters<typeof renderApp>[0] = {},
) {
  const app = await renderApp({ path: "/assistant", ...options });
  const { screen } = app;
  const log = screen.getByRole("log", { name: "Conversation" });
  const message = screen.getByRole("textbox", { name: "Message" });
  const workspace = screen.getByRole("region", { name: "Workspace" });
  const replies = log.getByRole("article", { name: "Assistant" });
  return {
    ...app,
    log,
    message,
    workspace,
    /** The Search box inside the Workspace. */
    box: workspace.getByRole("textbox", { name: "Search passages" }),
    /** The Assistant's Replies, in order. */
    replies,
    /**
     * Sends `text`, and waits until the Assistant has finished replying: its
     * Reply is there, and the Send button is back in place of Stop.
     */
    send: async (text: string) => {
      // On a phone the Chat may be behind its tab once the Reply is in.
      const hidden = { includeHidden: true } as const;
      const allReplies = screen
        .getByRole("log", { name: "Conversation", ...hidden })
        .getByRole("article", { name: "Assistant", ...hidden });
      const sendButton = screen.getByRole("button", {
        name: "Send",
        ...hidden,
      });
      const before = allReplies.elements().length;
      await message.fill(text);
      await screen.getByRole("button", { name: "Send" }).click();
      await vi.waitFor(() => {
        if (
          allReplies.elements().length <= before ||
          sendButton.query() === null
        ) {
          throw new Error("The Assistant is still replying.");
        }
      });
    },
  };
}

/**
 * Settles after the next two animation frames: by then the app has drawn
 * whatever its stores folded before the call (they fold once per frame).
 */
export function afterFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

/**
 * An Assistant whose every Reply starts at once, then waits for `call()`
 * before calling `search:start` with `query` and finishing. `called`
 * settles once the app has taken the call and asked for what comes next.
 */
export function launchOnCue(query: string) {
  let call: () => void = () => undefined;
  const calling = new Promise<void>((resolve) => {
    call = resolve;
  });
  let taken: () => void = () => undefined;
  const called = new Promise<void>((resolve) => {
    taken = resolve;
  });
  async function* reply(): AsyncGenerator<ReplyChunk> {
    yield { type: "started" };
    await calling;
    yield { type: "featureCall", name: "search:start", args: { query } };
    taken();
    yield { type: "finished" };
  }
  const assistant: AssistantApi = { reply: () => reply() };
  return { assistant, call: () => call(), called };
}
