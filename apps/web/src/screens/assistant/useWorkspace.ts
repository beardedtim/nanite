import {
  fittingOrEvery,
  type LookupPassage,
  type Message,
} from "@nanite/use-cases";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useManifestStore } from "../../state/manifestStoreContext";
import { useSearchesStore } from "../../state/searchesStoreContext";
import type { WorkspaceShown } from "../../state/useWorkspaceState";
import { currentLaunch } from "./currentLaunch";
import type { Tab } from "./tabs";

/** The tab the User chose, and what the Workspace had taken up when they did. */
interface Chosen {
  readonly opened: number;
  readonly tab: Tab;
}

/** The Workspace as the Assistant screen shows it. */
export interface ShownWorkspace {
  /** What the Workspace shows, or `null` when it is not shown. */
  readonly shown: WorkspaceShown | null;
  /** What it shows, in a word or two: Search, or a Passage's place. */
  readonly label: string;
  /** The tab selected when tabs switch between the Chat and the Workspace. */
  readonly tab: Tab;
  readonly choose: (tab: Tab) => void;
  /** Opens the Passage a Citation named in the Workspace. */
  readonly cite: (passage: LookupPassage) => void;
  readonly close: () => void;
}

/**
 * Carries out the Conversation's current Launch in the Workspace, opens the
 * Passages its Citations name there, and keeps the narrow screen's tab
 * choice.
 *
 * - The current Launch is handed to the store whenever it changes, so one
 *   that arrived while the User was on another page is taken up on return.
 *   The store ignores a Launch it already holds, so handing it the same one
 *   again as the Conversation streams on changes nothing.
 * - A tab choice holds only until the Workspace takes up the next Launch or
 *   Citation, which selects the Workspace; so does coming back to the page.
 */
export function useWorkspace(messages: readonly Message[]): ShownWorkspace {
  const searches = useSearchesStore();
  const { launch, cite, closeWorkspace } = searches;
  const workspace = searches.workspace();

  // A Launch searches the Collections it names that the Manifest still
  // lists, with only the Filters they declare; with none, every Collection.
  const collections = useManifestStore().state.manifest?.collections;
  const current = useMemo(() => currentLaunch(messages), [messages]);
  useEffect(() => {
    if (current !== undefined) {
      launch(
        current.key,
        current.query,
        fittingOrEvery(current.collections, collections ?? []),
      );
    }
  }, [current, collections, launch]);

  const [chosen, setChosen] = useState<Chosen>({
    opened: -1,
    tab: "workspace",
  });
  const choose = useCallback(
    (tab: Tab) => setChosen({ opened: workspace.opened, tab }),
    [workspace.opened],
  );

  const { shown } = workspace;
  return {
    shown,
    label: shown?.kind === "passage" ? shown.passage.where : "Search",
    tab: chosen.opened === workspace.opened ? chosen.tab : "workspace",
    choose,
    cite,
    close: closeWorkspace,
  };
}
