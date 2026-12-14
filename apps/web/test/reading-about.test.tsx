import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("reading About", () => {
  it("is headed About", async () => {
    const { screen } = await renderApp({ path: "/about" });

    await expect
      .element(
        screen
          .getByRole("main")
          .getByRole("heading", { level: 1, name: "About" }),
      )
      .toBeVisible();
  });

  it.each(["The library", "The Assistant", "Your notes", "Who makes it"])(
    "shows the section %s",
    async (name) => {
      const { screen } = await renderApp({ path: "/about" });

      await expect
        .element(
          screen.getByRole("main").getByRole("heading", { level: 2, name }),
        )
        .toBeVisible();
    },
  );

  it.each([
    { name: "Christian Classics Ethereal Library", href: "https://ccel.org" },
    { name: "ProductWard", href: "https://productward.com" },
  ])("links to $name in a new tab", async ({ name, href }) => {
    const { screen } = await renderApp({ path: "/about" });
    const link = screen.getByRole("main").getByRole("link", { name });

    await expect.element(link).toHaveAttribute("href", href);
    await expect.element(link).toHaveAttribute("target", "_blank");
    await expect.element(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
