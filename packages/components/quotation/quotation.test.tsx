import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { UiProvider } from "../ui-provider/UiProvider";
import { Quotation, type QuotationProps } from "./Quotation";

const text = "Our heart is restless, until it repose in Thee.";
const attribution = "Augustine, Confessions";
const source = "NPNF1 vol. 1, Augustine, Confessions, bk. 1, ch. 1";
/** The figure's name starts with the attribution, then the source if any. */
const namedByAttribution = /^Augustine, Confessions/u;

async function renderQuotation(props: QuotationProps) {
  return await render(
    <UiProvider>
      <Quotation {...props} />
    </UiProvider>,
  );
}

describe("Quotation", () => {
  it("shows the text as a quotation, in a figure named by its attribution", async () => {
    const screen = await renderQuotation({ text, attribution, source });
    const figure = screen.getByRole("figure", { name: namedByAttribution });

    await expect.element(figure).toBeVisible();
    await expect
      .element(figure.getByRole("blockquote"))
      .toHaveTextContent(text);
  });

  it("shows the source under the attribution when given", async () => {
    const screen = await renderQuotation({ text, attribution, source });

    await expect
      .element(screen.getByRole("figure").getByText(source))
      .toBeVisible();
  });

  it("is named by the attribution alone when there is no source", async () => {
    const screen = await renderQuotation({ text, attribution });

    await expect
      .element(screen.getByRole("figure", { name: attribution, exact: true }))
      .toBeVisible();
  });
});
