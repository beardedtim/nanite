import { UiProvider } from "@nanite/components";
import { type BaseLocationHook, Router } from "wouter";
import { AppRoutes } from "./routes";
import { Shell } from "./shell/Shell";

interface AppProps {
  /** Where the URL lives: the browser in production, memory in tests. */
  location: BaseLocationHook;
}

/**
 * The composition root. `main.tsx` and the tests both render this, so tests
 * exercise the real wiring. Swap only what sits at the edge (location, and
 * later the adapters that fill use-case ports), never feature contracts.
 * `UiProvider` sits outermost so every component below can use Chakra.
 */
export function App({ location }: AppProps) {
  return (
    <UiProvider>
      <Router hook={location}>
        <Shell>
          <AppRoutes />
        </Shell>
      </Router>
    </UiProvider>
  );
}
