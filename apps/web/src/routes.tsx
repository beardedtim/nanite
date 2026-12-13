import { lazy } from "react";
import { Route, Switch } from "wouter";
import { authCallbackPath } from "./paths";
import { AboutScreen } from "./screens/about/AboutScreen";
import { AssistantScreen } from "./screens/assistant/AssistantScreen";
import { AuthCallbackScreen } from "./screens/auth-callback/AuthCallbackScreen";
import { HomeScreen } from "./screens/home/HomeScreen";
import { NotFoundScreen } from "./screens/not-found/NotFoundScreen";
import { SearchScreen } from "./screens/search/SearchScreen";
import { AuthedShell } from "./shell/AuthedShell";
import { PublicShell } from "./shell/PublicShell";

// Notes is the only screen that needs the rich-text editor, so it loads in
// its own chunk and the other pages do not wait for the editor to download.
// Each shell shows its `Loading…` below the header while it loads.
const NotesScreen = lazy(() =>
  import("./screens/notes/NotesScreen").then((module) => ({
    default: module.NotesScreen,
  })),
);

/**
 * The route table: each path maps to exactly one screen, inside the shell
 * for it. Anyone may open a page in `PublicShell`; a page in `AuthedShell`
 * needs sign-in and a Manifest that lists its Section.
 */
export function AppRoutes() {
  return (
    <Switch>
      <Route path="/">
        <PublicShell>
          <HomeScreen />
        </PublicShell>
      </Route>
      {/* One route for the list and each note, so moving between notes
          keeps the same NotesScreen (and the feature's unsaved drafts). */}
      <Route path="/notes/:id?">
        <AuthedShell section="notes">
          <NotesScreen />
        </AuthedShell>
      </Route>
      <Route path="/assistant">
        <AuthedShell section="assistant">
          <AssistantScreen />
        </AuthedShell>
      </Route>
      <Route path="/search">
        <AuthedShell section="search">
          <SearchScreen />
        </AuthedShell>
      </Route>
      <Route path="/about">
        <PublicShell>
          <AboutScreen />
        </PublicShell>
      </Route>
      {/* Not lazy, so on a page load here the callback is queued ahead of
          the Session's restore. */}
      <Route path={authCallbackPath}>
        <PublicShell>
          <AuthCallbackScreen />
        </PublicShell>
      </Route>
      <Route>
        <PublicShell>
          <NotFoundScreen />
        </PublicShell>
      </Route>
    </Switch>
  );
}
