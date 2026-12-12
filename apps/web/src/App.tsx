import { UiProvider } from "@nanite/components";
import type {
  AssistantApi,
  Clock,
  IdGenerator,
  Identity,
  NotesRepository,
} from "@nanite/use-cases";
import { type BaseLocationHook, Router } from "wouter";
import { AppRoutes } from "./routes";
import { Shell } from "./shell/Shell";
import { ConversationsStateProvider } from "./state/ConversationsStateProvider";
import { NotesStateProvider } from "./state/NotesStateProvider";
import { SessionStateProvider } from "./state/SessionStateProvider";

interface AppProps {
  /** Where the URL lives: the browser in production, memory in tests. */
  location: BaseLocationHook;
  /** What fills the use-case ports: real storage in production, fakes in tests. */
  adapters: AppAdapters;
}

/** Every adapter the app runs its use-cases on. */
export interface AppAdapters {
  readonly notes: NotesRepository;
  readonly assistant: AssistantApi;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  /** Who the User is signed in as, and how they sign in and out. */
  readonly identity: Identity;
}

/**
 * The composition root. `main.tsx` and the tests both render this, so tests
 * exercise the real wiring. Swap only what sits at the edge (the location and
 * the adapters that fill use-case ports), never feature contracts.
 * `UiProvider` sits outermost so every component below can use Chakra. App
 * state sits above the routes, so it outlives any one screen. Adapters go
 * only to the state that runs the use-cases; screens and features never see
 * them.
 */
export function App({ location, adapters }: AppProps) {
  return (
    <UiProvider>
      <SessionStateProvider identity={adapters.identity}>
        <NotesStateProvider adapters={adapters}>
          <ConversationsStateProvider adapters={adapters}>
            <Router hook={location}>
              <Shell>
                <AppRoutes />
              </Shell>
            </Router>
          </ConversationsStateProvider>
        </NotesStateProvider>
      </SessionStateProvider>
    </UiProvider>
  );
}
