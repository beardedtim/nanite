import type {
  CollectionSearch,
  LookupPassage,
  PassageRef,
} from "@nanite/use-cases";
import { useCallback, useMemo, useRef, useState } from "react";

/** The Workspace beside the Assistant's Chat. */
interface WorkspaceState {
  /**
   * The key of the last Launch taken up, or `null` before the first. A
   * Launch with this key is not taken up again.
   */
  readonly launch: string | null;
  /** What it shows, or `null` while it is closed. */
  readonly shown: WorkspaceShown | null;
  /** How many Launches and Citations it has taken up: each brings it forward. */
  readonly opened: number;
}

const initialWorkspace: WorkspaceState = {
  launch: null,
  shown: null,
  opened: 0,
};

/** The ID of the Search a Launch with this key starts. */
export function launchSearchId(key: string): string {
  return `launch:${key}`;
}

/**
 * The ID of the Searches entry that holds the Passage the Workspace shows on
 * its own, opened from a Citation. It is not a Search: it never searches,
 * and only its Passage is used. No Launch (`launch:<key>`) or screen uses
 * it, and it is forgotten whenever the Workspace stops showing the Passage,
 * so it is never left in the Searches for anything that walks them to count.
 */
export const citationSearchId = "citation";

/** What the Workspace shows while open. */
export type WorkspaceShown =
  /** The Search the Launch `launch` started, with any Passage open in its panel. */
  | { readonly kind: "search"; readonly launch: string }
  /** A Passage a Citation named, on its own, with no Search behind it. */
  | { readonly kind: "passage"; readonly passage: LookupPassage };

/** What the Workspace does with the Searches. */
export interface WorkspaceSearches {
  readonly run: (
    id: string,
    query: string,
    collections: readonly CollectionSearch[],
  ) => void;
  readonly open: (id: string, ref: PassageRef) => void;
  /** Aborts every request of the Search and forgets it. */
  readonly forget: (id: string) => void;
}

/** The Workspace's state, and how to change it. */
export interface WorkspaceStore {
  /** What the Workspace shows, and the last Launch it took up. */
  readonly workspace: () => WorkspaceState;
  /**
   * Shows the Launch `key` in the Workspace, searching `query` in
   * `collections`, and opens the Workspace. Does nothing when `key` is already the
   * current Launch. Otherwise it replaces what the Workspace shows: the
   * previous Launch's Search, or a Passage shown alone, is forgotten and its
   * requests aborted.
   */
  readonly launch: (
    key: string,
    query: string,
    collections: readonly CollectionSearch[],
  ) => void;
  /**
   * Opens the Passage a Citation named: in the panel of the Launch's Search
   * when the Workspace shows one, and otherwise on its own, in place of
   * whatever Passage was shown alone. The Passage already shown alone is
   * only brought forward, not opened again.
   */
  readonly cite: (passage: LookupPassage) => void;
  /** Closes the Workspace until the next Launch or Citation. */
  readonly closeWorkspace: () => void;
}

/**
 * Holds the Workspace's state, over the Searches it shows. Members read a ref
 * as well as setting state, so a Launch right after a Citation sees it.
 */
export function useWorkspaceState({
  run,
  open,
  forget,
}: WorkspaceSearches): WorkspaceStore {
  const now = useRef<WorkspaceState>(initialWorkspace);
  const [workspace, setWorkspace] = useState<WorkspaceState>(initialWorkspace);
  const change = useCallback((next: WorkspaceState) => {
    now.current = next;
    setWorkspace(next);
  }, []);

  /** Forgets the Passage shown alone, if one is. */
  const forgetLonePassage = useCallback(() => {
    if (now.current.shown?.kind === "passage") {
      forget(citationSearchId);
    }
  }, [forget]);

  const launch = useCallback(
    (key: string, query: string, collections: readonly CollectionSearch[]) => {
      const { launch: previous, opened } = now.current;
      if (previous === key) {
        return;
      }
      if (previous !== null) {
        forget(launchSearchId(previous));
      }
      forgetLonePassage();
      run(launchSearchId(key), query, collections);
      change({
        launch: key,
        shown: { kind: "search", launch: key },
        opened: opened + 1,
      });
    },
    [forget, forgetLonePassage, run, change],
  );

  const cite = useCallback(
    (passage: LookupPassage) => {
      const { current } = now;
      const ref = { collectionId: passage.collectionId, id: passage.id };
      const opened = current.opened + 1;
      if (current.shown?.kind === "search") {
        open(launchSearchId(current.shown.launch), ref);
        change({ ...current, opened });
      } else if (
        current.shown?.kind === "passage" &&
        current.shown.passage.collectionId === ref.collectionId &&
        current.shown.passage.id === ref.id
      ) {
        // Already shown alone: brought forward (the phone's tab), not
        // opened again, so it neither reloads nor takes focus again.
        change({ ...current, opened });
      } else {
        open(citationSearchId, ref);
        change({ ...current, shown: { kind: "passage", passage }, opened });
      }
    },
    [open, change],
  );

  const closeWorkspace = useCallback(() => {
    forgetLonePassage();
    change({ ...now.current, shown: null });
  }, [forgetLonePassage, change]);

  return useMemo(
    () => ({ workspace: () => workspace, launch, cite, closeWorkspace }),
    [workspace, launch, cite, closeWorkspace],
  );
}
