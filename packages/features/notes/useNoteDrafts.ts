import type { Note } from "@nanite/use-cases";
import type { NoteEditorContract } from "@nanite/widgets";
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
 * The editor contract for the selected note, or `undefined` when there is no
 * note to edit.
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
): NoteEditorContract | undefined {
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

  return useMemo<NoteEditorContract | undefined>(() => {
    if (view === undefined) {
      return;
    }
    const { id } = view.note;
    return {
      note: view.note,
      status: view.status,
      change: (patch) => {
        drafts.change(id, patch);
      },
      remove: () => {
        drafts.remove(id);
      },
    };
  }, [drafts, view]);
}
