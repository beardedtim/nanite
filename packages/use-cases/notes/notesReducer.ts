import type { NotesEvent } from "./events";
import { type Note, sortByUpdatedNewestFirst, updatedAtTime } from "./note";

function settled(notes: readonly Note[]): NotesState {
  return {
    notes: sortByUpdatedNewestFirst(notes),
    status: "idle",
    error: null,
  };
}

function withoutNote(notes: readonly Note[], id: string): readonly Note[] {
  return notes.filter((note) => note.id !== id);
}

/** Fresh notes go first, so they win ties when sorted. */
function withNote(notes: readonly Note[], note: Note): readonly Note[] {
  return [note, ...withoutNote(notes, note.id)];
}

/**
 * Ignores an update for a note that is gone (a deleted note must not come
 * back) or one older than the note already held.
 */
function withUpdate(notes: readonly Note[], note: Note): readonly Note[] {
  const held = notes.find((candidate) => candidate.id === note.id);
  if (held === undefined || updatedAtTime(note) < updatedAtTime(held)) {
    return notes;
  }
  return withNote(notes, note);
}

export type NotesStatus = "idle" | "loading" | "saving" | "error";

export interface NotesState {
  /** Always sorted most recently edited first. */
  readonly notes: readonly Note[];
  readonly status: NotesStatus;
  /** A message for the user after a failure; cleared by the next success. */
  readonly error: string | null;
}

export const initialNotesState: NotesState = {
  notes: [],
  status: "idle",
  error: null,
};

/**
 * Gives each notes event its meaning. Pure. `status` tracks one operation,
 * so callers must run notes use-cases one at a time and must not cancel a
 * write mid-flight. The update checks are defence in depth, not a substitute.
 */
export function notesReducer(state: NotesState, event: NotesEvent): NotesState {
  switch (event.type) {
    case "notesLoading":
      return { ...state, status: "loading" };
    case "notesSaving":
      return { ...state, status: "saving" };
    case "notesLoaded":
      return settled(event.notes);
    case "noteCreated":
      return settled(withNote(state.notes, event.note));
    case "noteUpdated":
      return settled(withUpdate(state.notes, event.note));
    case "noteDeleted":
      return settled(withoutNote(state.notes, event.id));
    case "notesFailed":
      return { ...state, status: "error", error: event.message };
    default:
      // The compiler proves every event is handled; at runtime an unknown
      // event (say, from an older client) leaves state alone.
      event satisfies never;
      return state;
  }
}
