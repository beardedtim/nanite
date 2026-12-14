import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { UiProvider } from "../ui-provider/UiProvider";
import type { MarkdownLinks } from "./AnswerLink";
import { Markdown, type MarkdownProps } from "./Markdown";

function markdownFor(props: MarkdownProps) {
  return (
    <UiProvider>
      <Markdown {...props} />
    </UiProvider>
  );
}

const citationId = "0b6e4c2a-8f1d-4c3e-9a57-2d8f3e1b6c40";
const citation = `passage:${citationId}`;
const citationLabel = "Open Confessions › Book I › Chapter 1";

/**
 * A `links` that answers for `citation` alone, recording each activation into
 * `activated`.
 */
function citing(activated: string[]): MarkdownLinks {
  return (href) =>
    href === citation
      ? {
          label: citationLabel,
          activate: () => {
            activated.push(href);
          },
        }
      : undefined;
}

const later = "passage:7d1f2a90-later";

/**
 * Records each click and auxclick that reaches the document, and whether its
 * default (following the link: leaving the page or opening a tab) was
 * prevented. `stop` stops recording and returns what it saw.
 */
function browserDefaults() {
  const seen: [string, boolean][] = [];
  const record = (event: MouseEvent) => {
    seen.push([event.type, event.defaultPrevented]);
    // Whatever the app did, this test page must never leave.
    event.preventDefault();
  };
  document.addEventListener("click", record);
  document.addEventListener("auxclick", record);
  return {
    stop: () => {
      document.removeEventListener("click", record);
      document.removeEventListener("auxclick", record);
      return seen;
    },
  };
}

describe("Markdown, with links the caller handles", () => {
  it("makes a link that `links` answers for a link in the text, which stays in this tab", async () => {
    const activated: string[] = [];
    const screen = await render(
      markdownFor({
        source: `Rest is found in God [Conf. 1](${citation}).`,
        links: citing(activated),
      }),
    );

    const link = screen.getByRole("link", { name: "Conf. 1" });
    await expect.element(link).toBeVisible();
    await expect.element(link).toHaveAccessibleDescription(citationLabel);
    await expect.element(link).toHaveAttribute("href", citation);
    await expect.element(link).not.toHaveAttribute("target");
    await expect
      .element(screen.getByRole("paragraph"))
      .toHaveTextContent("Rest is found in God Conf. 1.");
    const here = globalThis.location.href;
    const followed = browserDefaults();

    await link.click();

    expect(activated).toStrictEqual([citation]);
    expect(followed.stop()).toStrictEqual([["click", true]]);
    expect(globalThis.location.href).toBe(here);
  });

  it("keeps every other way of following the link in this tab", async () => {
    const activated: string[] = [];
    const screen = await render(
      markdownFor({
        source: `Rest [Conf. 1](${citation}).`,
        links: citing(activated),
      }),
    );
    const link = screen.getByRole("link", { name: "Conf. 1" });
    await expect.element(link).toBeVisible();
    const here = globalThis.location.href;
    const followed = browserDefaults();

    await link.click({ modifiers: ["Control"] });
    await link.click({ modifiers: ["Meta"] });
    await link.click({ modifiers: ["Shift"] });
    await link.click({ modifiers: ["Alt"] });
    await link.click({ button: "middle" });
    link.element().focus();
    await userEvent.keyboard("{Enter}");

    expect(activated).toStrictEqual(Array.from({ length: 6 }, () => citation));
    expect(followed.stop()).toStrictEqual([
      ["click", true],
      ["click", true],
      ["click", true],
      ["click", true],
      ["auxclick", true],
      ["click", true],
    ]);
    expect(globalThis.location.href).toBe(here);
  });

  it("does not follow the link on a right click", async () => {
    const activated: string[] = [];
    const screen = await render(
      markdownFor({
        source: `Rest [Conf. 1](${citation}).`,
        links: citing(activated),
      }),
    );
    const link = screen.getByRole("link", { name: "Conf. 1" });
    await expect.element(link).toBeVisible();

    await link.click({ button: "right" });

    expect(activated).toStrictEqual([]);
  });

  it("shows a passage link that `links` does not answer for as plain text", async () => {
    const activated: string[] = [];
    const screen = await render(
      markdownFor({
        source: "Rest [Conf. 9](passage:9f0a1b2c-unknown).",
        links: citing(activated),
      }),
    );

    await expect
      .element(screen.getByRole("paragraph"))
      .toHaveTextContent("Rest Conf. 9.");
    await expect.element(screen.getByRole("link")).not.toBeInTheDocument();
    await expect.element(screen.getByRole("button")).not.toBeInTheDocument();
  });

  it("keeps other links as they are when `links` is given", async () => {
    const screen = await render(
      markdownFor({
        source: [
          "See [the docs](https://example.com/docs).",
          "",
          "Do not [click me](javascript:alert(1)).",
        ].join("\n"),
        links: citing([]),
      }),
    );

    const docs = screen.getByRole("link", { name: "the docs" });
    await expect
      .element(docs)
      .toHaveAttribute("href", "https://example.com/docs");
    await expect.element(docs).toHaveAttribute("target", "_blank");
    await expect
      .element(screen.getByRole("link", { name: "click me" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByRole("button")).not.toBeInTheDocument();
  });

  it("shows a passage link as plain text, and others as before, without `links`", async () => {
    const screen = await render(
      markdownFor({
        source: [
          `Rest [Conf. 1](${citation}).`,
          "",
          "See [the docs](https://example.com/docs).",
        ].join("\n"),
      }),
    );

    await expect
      .element(screen.getByText("Rest Conf. 1.", { exact: true }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Conf. 1" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByRole("button")).not.toBeInTheDocument();
    expect(
      screen.container.querySelector(`[href*="${citationId}"]`),
    ).toBeNull();
    await expect
      .element(screen.getByRole("link", { name: "the docs" }))
      .toHaveAttribute("target", "_blank");
  });

  it("keeps the focused link, and answers anew, when `links` changes", async () => {
    const source = `Rest [Conf. 1](${citation}), and [Conf. 2](${later}).`;
    const screen = await render(markdownFor({ source, links: citing([]) }));
    const control = screen.getByRole("link", { name: "Conf. 1" });
    await expect.element(control).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Conf. 2" }))
      .not.toBeInTheDocument();
    control.element().focus();
    const before = control.element();

    // A new Lookup lands: `links` now answers for `later` too.
    const answering: MarkdownLinks = (href) =>
      href === later
        ? { label: "Open Conf. 2", activate: () => undefined }
        : citing([])(href);
    await screen.rerender(markdownFor({ source, links: answering }));

    await expect
      .element(screen.getByRole("link", { name: "Conf. 2" }))
      .toHaveAccessibleDescription("Open Conf. 2");
    await expect.element(control).toHaveFocus();
    expect(control.element()).toBe(before);
  });
});
