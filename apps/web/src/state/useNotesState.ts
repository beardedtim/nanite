import {
  type Clock,
  createNote,
  deleteNote,
  type IdGenerator,
  initialNotesState,
  loadNotes,
  type Note,
  type NotesEvent,
  type NotesRepository,
  type NotesState,
  notesReducer,
  type UpdateNoteInput,
  updateNote,
} from "@nanite/use-cases";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { drain } from "./drain";
import { createSerialQueue } from "./serialQueue";

/** The adapters the notes use-cases run on. */
export interface NotesAdapters {
  readonly notes: NotesRepository;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

/** The app's notes: what the reducer holds, and the use-cases to change it. */
export interface NotesStore {
  readonly state: NotesState;
  /** True once the notes have loaded at least once. */
  readonly ready: boolean;
  /** Resolves the new note, or `undefined` if it was not stored. */
  readonly create: () => Promise<Note | undefined>;
  /** Resolves the stored note, or `undefined` if it was not stored. */
  readonly update: (input: UpdateNoteInput) => Promise<Note | undefined>;
  /** Resolves whether the note is gone from the store. */
  readonly remove: (id: string) => Promise<boolean>;
}

/**
 * Holds the notes state and runs the notes use-cases on `adapters`.
 *
 * - Every use-case goes through one queue, so they run one at a time in call
 *   order, as the reducer requires, and none is cancelled mid-flight.
 * - The notes load once, on mount. `ready` turns true when a load succeeds.
 * - A write (create, update, delete) queued while the notes have not loaded
 *   first loads them again, in the same queue. If that load fails, the write
 *   does not run and resolves as failed: the reducer clears `error` on any
 *   success, so a write that went ahead would hide the failed load behind a
 *   list missing the stored notes. The failed load's error stays on screen,
 *   and the next write tries again.
 *
 * `adapters` are fixed for the lifetime of the component: the first ones are
 * kept and later ones ignored. Swapping storage under loaded notes would
 * leave the state describing the wrong store; remount (with a `key`) instead.
 */
export function useNotesState(adapters: NotesAdapters): NotesStore {
  const [ports] = useState(adapters);
  const [state, dispatch] = useReducer(notesReducer, initialNotesState);
  const [ready, setReady] = useState(false);
  const [enqueue] = useState(createSerialQueue);
  // Read inside queued tasks, which outlive the render that queued them.
  const loaded = useRef<boolean>(false);

  /** Runs one use-case to its end. Call only from inside the queue. */
  const runNow = useCallback(
    <Returned>(
      start: () => AsyncGenerator<NotesEvent, Returned>,
    ): Promise<Returned> => drain(start(), dispatch),
    [],
  );

  /** Loads the notes. Call only from inside the queue. */
  const loadNow = useCallback(async (): Promise<boolean> => {
    const notes = await runNow(() => loadNotes({}, ports));
    if (notes === undefined) {
      return false;
    }
    loaded.current = true;
    setReady(true);
    return true;
  }, [ports, runNow]);

  const write = useCallback(
    <Returned>(
      start: () => AsyncGenerator<NotesEvent, Returned>,
      fallback: Returned,
    ): Promise<Returned> =>
      enqueue(async () => {
        if (!(loaded.current || (await loadNow()))) {
          return fallback;
        }
        return runNow(start);
      }),
    [enqueue, loadNow, runNow],
  );

  // StrictMode runs effects twice on mount, on the same instance, so the ref
  // survives and the second run finds the load already started.
  const loadStarted = useRef<boolean>(false);
  useEffect(() => {
    if (loadStarted.current) {
      return;
    }
    loadStarted.current = true;
    void enqueue(loadNow);
  }, [enqueue, loadNow]);

  const actions = useMemo(
    () => ({
      create: () => write(() => createNote({}, ports), undefined),
      update: (input: UpdateNoteInput) =>
        write(() => updateNote(input, ports), undefined),
      remove: (id: string) => write(() => deleteNote({ id }, ports), false),
    }),
    [ports, write],
  );

  return useMemo(() => ({ state, ready, ...actions }), [state, ready, actions]);
}
