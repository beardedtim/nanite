import { fittingOrEvery, type Message } from "@nanite/use-cases";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useManifestStore } from "../../state/manifestStoreContext";
import { useSearchesStore } from "../../state/searchesStoreContext";
import { currentLaunch } from "./currentLaunch";
import type { Tab } from "./tabs";

/** The tab the User chose, and the Launch they chose it on. */
interface Chosen {
  readonly launch: string | null;
  readonly tab: Tab;
}

/** The Workspace as the Assistant screen shows it. */
export interface ShownWorkspace {
  /** The key of the Launch the Workspace shows, or `null` when it is not shown. */
  readonly shown: string | null;
  /** The tab selected when tabs switch between the Chat and the Workspace. */
  readonly tab: Tab;
  readonly choose: (tab: Tab) => void;
  readonly close: () => void;
}

/**
 * Carries out the Conversation's current Launch in the Workspace, and keeps
 * the narrow screen's tab choice.
 *
 * - The current Launch is handed to the store whenever it changes, so one
 *   that arrived while the User was on another page is taken up on return.
 *   The store ignores a Launch it already holds, so handing it the same one
 *   again as the Conversation streams on changes nothing.
 * - A tab choice holds only for the Launch it was made on: a new Launch, or
 *   coming back to the page, selects Search.
 */
export function useWorkspace(messages: readonly Message[]): ShownWorkspace {
  const searches = useSearchesStore();
  const { launch, closeWorkspace } = searches;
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
    launch: null,
    tab: "search",
  });
  const choose = useCallback(
    (tab: Tab) => setChosen({ launch: workspace.launch, tab }),
    [workspace.launch],
  );

  return {
    shown: workspace.closed ? null : workspace.launch,
    tab: chosen.launch === workspace.launch ? chosen.tab : "search",
    choose,
    close: closeWorkspace,
  };
}
