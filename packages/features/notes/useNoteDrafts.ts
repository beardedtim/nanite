import { useStableActions } from "@nanite/components";
import type { Note } from "@nanite/use-cases";
import type { NoteEditorActions, NoteEditorContract } from "@nanite/widgets";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { type DraftPorts, NoteDrafts, storedView } from "./noteDrafts";

/**
 * The editor contract for the selected note: its `state`, or `undefined` when
 * there is no note to edit, and its `actions`. The actions keep one identity
 * for the calling component's lifetime. `change` and `remove` act on the note
 * shown when they are called, and do nothing while no note is shown.
 *
 * Unsaved drafts live as long as the calling component (the Notes feature),
 * so leaving a note and coming back shows its draft. When the component
 * unmounts or the page is hidden, each unsaved draft is saved at once; if
 * that fails after unmounting, nothing here can show it, so the parent's
 * `error` is how the user finds out.
 */
export function useNoteDrafts(
  selectedId: string | null,
  selectedNote: Note | undefined,
  ports: DraftPorts,
  autosaveDelayMs: number,
): {
  readonly state: NoteEditorContract | undefined;
  readonly actions: NoteEditorActions;
} {
  const latest = useRef({ ports, autosaveDelayMs });
  useLayoutEffect(() => {
    latest.current = { ports, autosaveDelayMs };
  }, [ports, autosaveDelayMs]);
  const [drafts] = useState(
    () =>
      new NoteDrafts(
        () => latest.current.ports,
        () => latest.current.autosaveDelayMs,
      ),
  );

  const noteId = selectedNote?.id;
  const snapshot = useSyncExternalStore(drafts.subscribe, () =>
    noteId === undefined ? undefined : drafts.snapshot(noteId),
  );
  // A note opened for the first time shows its stored copy until the layout
  // effect below gives it a session, before the browser paints.
  const fresh = useMemo(
    () => (selectedNote === undefined ? undefined : storedView(selectedNote)),
    [selectedNote],
  );
  const view = snapshot === "removed" ? undefined : (snapshot ?? fresh);

  // Rendering only reads the store; what is shown is recorded here, once
  // React has committed it, so a discarded render leaves nothing behind.
  useLayoutEffect(() => {
    drafts.show(selectedId, selectedNote);
  }, [drafts, selectedId, selectedNote]);

  // Closing or reloading the tab unmounts nothing, so waiting edits are also
  // sent when the page is hidden or unloaded. Best effort: the parent's
  // queue and storage usually write before the page goes, but not if the
  // queue is still busy with earlier work.
  useEffect(() => {
    const flush = () => {
      drafts.flushAll();
    };
    const flushIfHidden = () => {
      if (document.visibilityState === "hidden") {
        drafts.flushAll();
      }
    };
    globalThis.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flushIfHidden);
    return () => {
      globalThis.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flushIfHidden);
      drafts.flushAll();
    };
  }, [drafts]);

  const state = useMemo<NoteEditorContract | undefined>(
    () =>
      view === undefined ? undefined : { note: view.note, status: view.status },
    [view],
  );
  // The ID of the note shown, read by the actions when called: the latest
  // committed render's, which is the note the editor shows.
  const shownId = view?.note.id;
  const actions = useStableActions<NoteEditorActions>({
    change: (patch) => {
      if (shownId !== undefined) {
        drafts.change(shownId, patch);
      }
    },
    remove: () => {
      if (shownId !== undefined) {
        drafts.remove(shownId);
      }
    },
  });
  return { state, actions };
}
