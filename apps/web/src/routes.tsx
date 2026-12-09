import { Route, Switch } from "wouter";
import { AboutScreen } from "./screens/about/AboutScreen";
import { HomeScreen } from "./screens/home/HomeScreen";
import { NotFoundScreen } from "./screens/not-found/NotFoundScreen";
import { NotesScreen } from "./screens/notes/NotesScreen";

/** The route table: each path maps to exactly one screen. */
export function AppRoutes() {
  return (
    <Switch>
      <Route component={HomeScreen} path="/" />
      {/* One route for the list and each note, so moving between notes
          keeps the same NotesScreen (and the feature's unsaved drafts). */}
      <Route component={NotesScreen} path="/notes/:id?" />
      <Route component={AboutScreen} path="/about" />
      <Route component={NotFoundScreen} />
    </Switch>
  );
}
