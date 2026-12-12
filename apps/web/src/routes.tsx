import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import { authCallbackPath } from "./paths";
import { AboutScreen } from "./screens/about/AboutScreen";
import { AssistantScreen } from "./screens/assistant/AssistantScreen";
import { AuthCallbackScreen } from "./screens/auth-callback/AuthCallbackScreen";
import { HomeScreen } from "./screens/home/HomeScreen";
import { NotFoundScreen } from "./screens/not-found/NotFoundScreen";

// Notes is the only screen that needs the rich-text editor, so it loads in
// its own chunk and the other pages do not wait for the editor to download.
const NotesScreen = lazy(() =>
  import("./screens/notes/NotesScreen").then((module) => ({
    default: module.NotesScreen,
  })),
);

/** The route table: each path maps to exactly one screen. */
export function AppRoutes() {
  return (
    <Suspense fallback={<p role="status">Loading…</p>}>
      <Switch>
        <Route component={HomeScreen} path="/" />
        {/* One route for the list and each note, so moving between notes
            keeps the same NotesScreen (and the feature's unsaved drafts). */}
        <Route component={NotesScreen} path="/notes/:id?" />
        <Route component={AssistantScreen} path="/assistant" />
        <Route component={AboutScreen} path="/about" />
        {/* Not lazy, so on a page load here the callback is queued ahead of
            the Session's restore. */}
        <Route component={AuthCallbackScreen} path={authCallbackPath} />
        <Route component={NotFoundScreen} />
      </Switch>
    </Suspense>
  );
}
