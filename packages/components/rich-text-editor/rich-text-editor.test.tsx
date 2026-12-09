import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { UiProvider } from "../ui-provider/UiProvider";
import { RichTextEditor, type RichTextEditorProps } from "./RichTextEditor";

/** Records every Markdown string the editor reports. */
function recordChanges() {
  const changes: string[] = [];
  const onChange = (markdown: string) => {
    changes.push(markdown);
  };
  return { changes, onChange };
}

function editorFor(props: RichTextEditorProps) {
  return (
    <UiProvider>
      <RichTextEditor {...props} />
    </UiProvider>
  );
}

describe("RichTextEditor", () => {
  it("is a multi-line textbox named by its label", async () => {
    const { onChange } = recordChanges();
    const screen = await render(
      editorFor({ label: "Body", value: "", onChange, placeholder: "Write…" }),
    );

    const textbox = screen.getByRole("textbox", { name: "Body" });
    await expect.element(textbox).toHaveAttribute("aria-multiline", "true");
    await expect.element(textbox).toHaveAttribute("aria-placeholder", "Write…");
    await expect.element(screen.getByText("Body")).toBeVisible();
  });

  it("shows its Markdown value as formatted text", async () => {
    const { onChange } = recordChanges();
    const screen = await render(
      editorFor({ label: "Body", value: "# Groceries\n\nMilk", onChange }),
    );

    const textbox = screen.getByRole("textbox", { name: "Body" });
    await expect
      .element(textbox.getByRole("heading", { name: "Groceries" }))
      .toBeVisible();
    await expect.element(textbox.getByText("Milk")).toBeVisible();
  });

  it("reports what the user types as Markdown", async () => {
    const { changes, onChange } = recordChanges();
    const screen = await render(
      editorFor({ label: "Body", value: "", onChange }),
    );

    await screen.getByRole("textbox", { name: "Body" }).click();
    await userEvent.keyboard("Hello {Control>}b{/Control}world");

    await expect.poll(() => changes.at(-1)).toBe("Hello **world**");
  });

  it("follows a new value from outside without reporting it back", async () => {
    const { changes, onChange } = recordChanges();
    const screen = await render(
      editorFor({ label: "Body", value: "First note", onChange }),
    );
    const textbox = screen.getByRole("textbox", { name: "Body" });
    await expect.element(textbox).toHaveTextContent("First note");

    await screen.rerender(
      editorFor({ label: "Body", value: "## Second note", onChange }),
    );

    await expect
      .element(textbox.getByRole("heading", { name: "Second note" }))
      .toBeVisible();
    await expect.element(textbox).not.toHaveTextContent("First note");
    expect(changes).toStrictEqual([]);
  });

  it("keeps what the user is typing when a stale value arrives", async () => {
    const { onChange } = recordChanges();
    const screen = await render(
      editorFor({ label: "Body", value: "", onChange }),
    );
    const textbox = screen.getByRole("textbox", { name: "Body" });

    await textbox.click();
    await userEvent.keyboard("Typed by hand");
    await screen.rerender(
      editorFor({ label: "Body", value: "Stale from the server", onChange }),
    );

    await expect.element(textbox).toHaveTextContent("Typed by hand");
    await expect.element(textbox).not.toHaveTextContent("Stale");
  });

  it("shows its placeholder only while empty", async () => {
    const { onChange } = recordChanges();
    const screen = await render(
      editorFor({ label: "Body", value: "", onChange, placeholder: "Write…" }),
    );
    const textbox = screen.getByRole("textbox", { name: "Body" });
    await expect.element(textbox).toHaveAttribute("aria-placeholder", "Write…");

    await textbox.click();
    // An empty heading is not an empty paragraph, so the placeholder goes.
    await userEvent.keyboard("# ");

    await expect
      .element(textbox.getByRole("heading", { level: 1 }))
      .toBeInTheDocument();
    await expect.element(textbox).not.toHaveAttribute("aria-placeholder");
  });
});
