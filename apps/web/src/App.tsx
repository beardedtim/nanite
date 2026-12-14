import { UiProvider } from "@nanite/components";
import type {
  AppearancePreferences,
  AssistantApi,
  Clock,
  FeaturedPassages,
  IdGenerator,
  Identity,
  ManifestApi,
  NotesRepository,
  SearchApi,
  SystemAppearance,
} from "@nanite/use-cases";
import { type BaseLocationHook, Router } from "wouter";
import { AppRoutes } from "./routes";
import { ColorSchemeStateProvider } from "./state/ColorSchemeStateProvider";
import { ConversationsStateProvider } from "./state/ConversationsStateProvider";
import { FeaturedPassageStateProvider } from "./state/FeaturedPassageStateProvider";
import { ManifestStateProvider } from "./state/ManifestStateProvider";
import { NotesStateProvider } from "./state/NotesStateProvider";
import { QueryStateProvider } from "./state/QueryStateProvider";
import { SearchesStateProvider } from "./state/SearchesStateProvider";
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
  /** Where Search finds Passages. */
  readonly search: SearchApi;
  /** Chooses Home's featured passage. */
  readonly featured: FeaturedPassages;
  readonly clock: Clock;
  readonly ids: IdGenerator;
  /** Who the User is signed in as, and how they sign in and out. */
  readonly identity: Identity;
  /** What the API says about the signed-in User: their name and Sections. */
  readonly manifest: ManifestApi;
  /** Where the User's chosen Color Scheme is kept between visits. */
  readonly appearance: AppearancePreferences;
  /** Whether the system prefers dark, followed until the User chooses. */
  readonly systemAppearance: SystemAppearance;
}

/**
 * The composition root. `main.tsx` and the tests both render this, so tests
 * exercise the real wiring. Swap only what sits at the edge (the location and
 * the adapters that fill use-case ports), never feature contracts.
 * `UiProvider` sits outermost so every component below can use Chakra, with
 * the Color Scheme right under it, since it draws the whole page. The query
 * cache sits right under it, outermost of the app state, and holds the
 * Manifest. App state sits above the routes, so it outlives any one screen;
 * the routes choose a shell for each screen. The Manifest sits right under
 * the Session it follows, with no `key`: it resets itself when the User
 * changes, so nothing below remounts on sign-in. Adapters go only to the
 * state that runs the use-cases; screens and features never see them.
 */
export function App({ location, adapters }: AppProps) {
  return (
    <UiProvider>
      <ColorSchemeStateProvider
        preferences={adapters.appearance}
        system={adapters.systemAppearance}
      >
        <QueryStateProvider>
          <SessionStateProvider identity={adapters.identity}>
            <ManifestStateProvider manifest={adapters.manifest}>
              <NotesStateProvider adapters={adapters}>
                <ConversationsStateProvider adapters={adapters}>
                  <SearchesStateProvider adapters={adapters}>
                    <FeaturedPassageStateProvider featured={adapters.featured}>
                      <Router hook={location}>
                        <AppRoutes />
                      </Router>
                    </FeaturedPassageStateProvider>
                  </SearchesStateProvider>
                </ConversationsStateProvider>
              </NotesStateProvider>
            </ManifestStateProvider>
          </SessionStateProvider>
        </QueryStateProvider>
      </ColorSchemeStateProvider>
    </UiProvider>
  );
}
