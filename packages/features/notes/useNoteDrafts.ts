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

const autosaveDelayMs = 500;

/**
 * The editor contract for the selected note, or `undefined` when there is no
 * note to edit.
 *
 * Unsaved drafts live as long as the calling component (the Notes feature),
 * so leaving a note and coming back shows its draft. When the component
 * unmounts, each unsaved draft gets one last save; if that fails, nothing
 * here can show it, so the parent's `error` is how the user finds out.
 */
export function useNoteDrafts(
  selectedId: string | null,
  selectedNote: Note | undefined,
  ports: DraftPorts,
): NoteEditorContract | undefined {
  const portsRef = useRef(ports);
  useLayoutEffect(() => {
    portsRef.current = ports;
  }, [ports]);
  const [drafts] = useState(
    () => new NoteDrafts(() => portsRef.current, autosaveDelayMs),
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

  useEffect(
    () => () => {
      drafts.flushAll();
    },
    [drafts],
  );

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
