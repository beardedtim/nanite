import { Route, Switch } from "wouter";
import { AboutScreen } from "./screens/about/AboutScreen";
import { HomeScreen } from "./screens/home/HomeScreen";
import { NotFoundScreen } from "./screens/not-found/NotFoundScreen";

/** The route table: each path maps to exactly one screen. */
export function AppRoutes() {
  return (
    <Switch>
      <Route component={HomeScreen} path="/" />
      <Route component={AboutScreen} path="/about" />
      <Route component={NotFoundScreen} />
    </Switch>
  );
}
