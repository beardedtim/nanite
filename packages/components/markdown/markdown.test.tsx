import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { UiProvider } from "../ui-provider/UiProvider";
import { Markdown, type MarkdownProps } from "./Markdown";

function markdownFor(props: MarkdownProps) {
  return (
    <UiProvider>
      <Markdown {...props} />
    </UiProvider>
  );
}

const cursor = "▍";
const footnoteHref = /^#.+fn-1$/u;

describe("Markdown", () => {
  it("shows headings at their levels", async () => {
    const screen = await render(
      markdownFor({ source: "# Groceries\n\n## Dairy\n\nMilk" }),
    );

    await expect
      .element(screen.getByRole("heading", { level: 1, name: "Groceries" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { level: 2, name: "Dairy" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("paragraph"))
      .toHaveTextContent("Milk");
  });

  it("shows bulleted and numbered lists", async () => {
    const screen = await render(
      markdownFor({ source: "- Milk\n- Eggs\n\n1. Shop\n2. Cook" }),
    );

    const lists = screen.getByRole("list");
    await expect.element(lists.nth(0)).toBeVisible();
    expect(lists.all()).toHaveLength(2);
    expect(
      lists
        .nth(0)
        .getByRole("listitem")
        .all()
        .map((item) => item.element().textContent),
    ).toStrictEqual(["Milk", "Eggs"]);
    expect(
      lists
        .nth(1)
        .getByRole("listitem")
        .all()
        .map((item) => item.element().textContent),
    ).toStrictEqual(["Shop", "Cook"]);
  });

  it("shows inline and fenced code as code", async () => {
    const screen = await render(
      markdownFor({
        source: "Run `pnpm test` now.\n\n```ts\nconst answer = 42;\n```",
      }),
    );

    const code = screen.getByRole("code");
    await expect.element(code.nth(0)).toHaveTextContent("pnpm test");
    await expect.element(code.nth(1)).toHaveTextContent("const answer = 42;");
  });

  it("shows emphasis", async () => {
    const screen = await render(markdownFor({ source: "A **bold** _move_" }));

    await expect.element(screen.getByRole("strong")).toHaveTextContent("bold");
    await expect
      .element(screen.getByRole("emphasis"))
      .toHaveTextContent("move");
  });

  it("opens links that leave the app in a new tab, without giving that tab access to the app", async () => {
    const screen = await render(
      markdownFor({
        source: [
          'See [the docs](https://example.com/docs "Docs home").',
          "",
          "Mail [us](mailto:team@example.com).",
        ].join("\n"),
      }),
    );

    const docs = screen.getByRole("link", { name: "the docs" });
    await expect
      .element(docs)
      .toHaveAttribute("href", "https://example.com/docs");
    await expect.element(docs).toHaveAttribute("title", "Docs home");
    await expect.element(docs).toHaveAttribute("target", "_blank");
    await expect.element(docs).toHaveAttribute("rel", "noopener noreferrer");
    const mail = screen.getByRole("link", { name: "us" });
    await expect.element(mail).toHaveAttribute("target", "_blank");
  });

  it("turns autolinks into links that open in a new tab", async () => {
    const screen = await render(
      markdownFor({ source: "Try <https://example.com> or www.example.org." }),
    );

    const angle = screen.getByRole("link", { name: "https://example.com" });
    await expect.element(angle).toHaveAttribute("target", "_blank");
    const bare = screen.getByRole("link", { name: "www.example.org" });
    await expect
      .element(bare)
      .toHaveAttribute("href", "http://www.example.org");
    await expect.element(bare).toHaveAttribute("target", "_blank");
  });

  it.each([
    ["a relative link", "[your notes](/notes)", "/notes"],
    ["a bare relative link", "[your notes](notes)", "notes"],
    [
      "a protocol-relative link",
      "[your notes](//example.com/notes)",
      "//example.com/notes",
    ],
  ])(
    "opens %s in a new tab, so the app is not reloaded",
    async (_name, source, href) => {
      const screen = await render(markdownFor({ source }));

      const link = screen.getByRole("link", { name: "your notes" });
      await expect.element(link).toHaveAttribute("href", href);
      await expect.element(link).toHaveAttribute("target", "_blank");
      await expect.element(link).toHaveAttribute("rel", "noopener noreferrer");
    },
  );

  it("keeps in-page links and footnotes in this tab", async () => {
    const screen = await render(
      markdownFor({
        source: [
          "Back to [top](#top).",
          "",
          "A claim[^1].",
          "",
          "[^1]: A source.",
        ].join("\n"),
      }),
    );

    const top = screen.getByRole("link", { name: "top" });
    await expect.element(top).toHaveAttribute("href", "#top");
    await expect.element(top).not.toHaveAttribute("target");
    const reference = screen.getByRole("link", { name: "1", exact: true });
    await expect
      .element(reference)
      .toHaveAttribute("href", expect.stringMatching(footnoteHref));
    await expect.element(reference).not.toHaveAttribute("target");
    await expect
      .element(screen.getByRole("link", { name: "Back to reference 1" }))
      .not.toHaveAttribute("target");
  });

  it("links each text's footnotes to its own notes, when several are shown", async () => {
    const screen = await render(
      <UiProvider>
        <Markdown source={["First[^1].", "", "[^1]: First note."].join("\n")} />
        <Markdown
          source={["Second[^1].", "", "[^1]: Second note."].join("\n")}
        />
      </UiProvider>,
    );

    const references = screen.getByRole("link", { name: "1", exact: true });
    await expect.element(references.nth(1)).toBeInTheDocument();
    /** The text of the element a link jumps to. */
    const target = (link: Element) =>
      document.querySelector(
        `#${CSS.escape(link.getAttribute("href")?.slice(1) ?? "")}`,
      )?.textContent;
    const [first, second] = references.elements();
    expect(first && target(first)).toContain("First note.");
    expect(second && target(second)).toContain("Second note.");
    // Each reference is described by its own text's "Footnotes" heading.
    await expect
      .element(references.nth(0))
      .toHaveAccessibleDescription("Footnotes");
    await expect
      .element(references.nth(1))
      .toHaveAccessibleDescription("Footnotes");
    const ids = [...document.querySelectorAll("[id]")].map((each) => each.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each([
    ["a javascript: link", "Do not [click me](javascript:alert(1))."],
    ["a data: link", "Do not [click me](data:text/html,hi)."],
    ["a javascript: autolink", "Do not <javascript:alert(1)>."],
    ["a data: autolink", "Do not <data:text/html,hi>."],
  ])("shows %s as plain text", async (_name, source) => {
    const screen = await render(markdownFor({ source }));

    await expect.element(screen.getByRole("paragraph")).toBeVisible();
    await expect.element(screen.getByRole("link")).not.toBeInTheDocument();
  });

  it("shows an image as its alt text, without loading it", async () => {
    const screen = await render(
      markdownFor({
        source: "Look: ![a cat](https://example.com/cat.png)",
      }),
    );

    await expect.element(screen.getByRole("img")).not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("paragraph"))
      .toHaveTextContent("Look: a cat");
  });

  it("shows GitHub Flavored tables and strikethrough", async () => {
    const screen = await render(
      markdownFor({
        source: [
          "| Item | Qty |",
          "| ---- | --: |",
          "| Milk | 2 |",
          "",
          "~~Eggs~~",
        ].join("\n"),
      }),
    );

    const table = screen.getByRole("table");
    await expect
      .element(table.getByRole("columnheader", { name: "Item" }))
      .toBeVisible();
    await expect
      .element(table.getByRole("cell", { name: "Milk" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("deletion"))
      .toHaveTextContent("Eggs");
  });

  it("shows HTML in the source as the text it is", async () => {
    const lines = [
      "How do I use a <form> here?",
      "Some <b>big</b> <strong>bold</strong> text.",
      'See <img src="missing.png" onerror="console.log(1)"> there.',
      'A <a href="https://example.com">link</a> and an <iframe src="https://example.com"></iframe>.',
    ];
    const screen = await render(
      markdownFor({
        source: [
          ...lines.flatMap((line) => [line, ""]),
          "<script>console.log(1)</script>",
        ].join("\n"),
      }),
    );

    await Promise.all(
      lines.map((line) =>
        expect.element(screen.getByText(line, { exact: true })).toBeVisible(),
      ),
    );
    await expect.element(screen.getByRole("strong")).not.toBeInTheDocument();
    await expect.element(screen.getByRole("img")).not.toBeInTheDocument();
    await expect.element(screen.getByRole("link")).not.toBeInTheDocument();
    // Elements with no role to query by: none may exist at all.
    expect(
      screen.container.querySelectorAll("form, b, iframe, script"),
    ).toHaveLength(0);
  });

  it("shows a cursor, hidden from assistive tech, while streaming", async () => {
    const screen = await render(
      markdownFor({ source: "Still typ", streaming: true }),
    );

    const shown = screen.getByText(cursor);
    await expect.element(shown).toBeVisible();
    await expect.element(shown).toHaveAttribute("aria-hidden", "true");
    await expect
      .element(screen.getByRole("paragraph"))
      .toHaveTextContent("Still typ");
  });

  it("shows no cursor once the source is complete", async () => {
    const screen = await render(
      markdownFor({ source: "Still typ", streaming: true }),
    );
    await expect.element(screen.getByText(cursor)).toBeVisible();

    await screen.rerender(markdownFor({ source: "Still typing." }));

    await expect.element(screen.getByText("Still typing.")).toBeVisible();
    await expect.element(screen.getByText(cursor)).not.toBeInTheDocument();
  });
});
