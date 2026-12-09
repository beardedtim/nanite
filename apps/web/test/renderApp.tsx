import { StrictMode } from "react";
import { render } from "vitest-browser-react";
import { memoryLocation } from "wouter/memory-location";
import { App } from "../src/App";

interface RenderAppOptions {
  /** The URL the user opens. */
  path?: string;
}

/**
 * Renders the whole app, as a user would open it, at `path`.
 * Only the edge is faked: the URL lives in memory instead of the address bar.
 */
export async function renderApp({ path = "/" }: RenderAppOptions = {}) {
  const location = memoryLocation({ path, record: true });
  const screen = await render(
    <StrictMode>
      <App location={location.hook} />
    </StrictMode>,
  );

  return {
    screen,
    /** The URL the user would see in the address bar right now. */
    url: (): string | undefined => location.history.at(-1),
  };
}
