import { PageHeading, useStableActions } from "@nanite/components";
import {
  type NoteChanges,
  Notes,
  NotesActionsContext,
  type NotesContract,
  NotesContext,
} from "@nanite/features";
import { displayTitle } from "@nanite/use-cases";
import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { useLocation, useParams } from "wouter";
import { useNotesStore } from "../../state/notesStoreContext";

const notesPath = "/notes";

/**
 * The URL of a note. Wouter runs `decodeURI` over the path before matching,
 * which turns this back into the ID for any ID without URI-reserved
 * characters (`;/?:@&=+$,#`), such as the UUIDs the app makes. `decodeURI`
 * leaves those characters escaped, so an ID holding one would not match.
 */
function notePath(id: string): string {
  return `${notesPath}/${encodeURIComponent(id)}`;
}

/**
 * The notes list and editor. Turns the URL's note ID and the app's notes
 * into the Notes contract. `/notes` and `/notes/:id` share this screen, so
 * moving between notes does not remount it.
 */
export function NotesScreen() {
  const { state, ready, create, update, remove } = useNotesStore();
  const [, navigate] = useLocation();
  const selectedId = useParams<{ id?: string }>().id ?? null;

  // Where the user is now, for actions that settle later: the open note's
  // ID, `null` on the list, or `undefined` once this screen is gone (the user
  // left the notes routes).
  const whereNow = useRef<string | null | undefined>(selectedId);
  useLayoutEffect(() => {
    whereNow.current = selectedId;
    return () => {
      whereNow.current = undefined;
    };
  }, [selectedId]);

  const notes = useMemo(
    () =>
      state.notes.map((note) => ({ id: note.id, title: displayTitle(note) })),
    [state.notes],
  );
  const selectedNote = useMemo(
    () =>
      selectedId === null
        ? undefined
        : state.notes.find((note) => note.id === selectedId),
    [state.notes, selectedId],
  );

  const open = useCallback(
    (id: string) => {
      if (id !== whereNow.current) {
        navigate(notePath(id));
      }
    },
    [navigate],
  );
  // Navigate only once the use-cases have settled, so the URL never points
  // at a note the store does not hold, and only if the user is still where
  // they asked: not on another note, and not on another page.
  const createAndOpen = useCallback(() => {
    const askedFrom = whereNow.current;
    void create().then((note) => {
      if (note !== undefined && whereNow.current === askedFrom) {
        navigate(notePath(note.id));
      }
    });
  }, [create, navigate]);
  const save = useCallback(
    async (id: string, changes: NoteChanges) =>
      (await update({ id, ...changes })) !== undefined,
    [update],
  );
  const removeAndLeave = useCallback(
    async (id: string) => {
      const removed = await remove(id);
      // Replace the deleted note's entry, so Back does not return to it.
      if (removed && whereNow.current === id) {
        navigate(notesPath, { replace: true });
      }
      return removed;
    },
    [remove, navigate],
  );

  const contract = useMemo<NotesContract>(
    () => ({
      notes,
      selectedId,
      selectedNote,
      ready,
      error: state.error,
    }),
    [notes, selectedId, selectedNote, ready, state.error],
  );
  const actions = useStableActions({
    open,
    create: createAndOpen,
    save,
    remove: removeAndLeave,
  });

  return (
    <>
      <PageHeading>Notes</PageHeading>
      <NotesContext value={contract}>
        <NotesActionsContext value={actions}>
          <Notes />
        </NotesActionsContext>
      </NotesContext>
    </>
  );
}
