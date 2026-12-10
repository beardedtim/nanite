import type { Note } from "./note";

/**
 * Everything the notes use-cases report. `notesLoading` and `notesSaving`
 * mark the start of work, so the reducer alone can drive `status`. Every
 * failure is reported as `notesFailed`; the use-cases never throw.
 *
 * Callers must run notes use-cases one at a time and must not cancel a write
 * (create, update, delete) mid-flight: `status` tracks a single operation.
 */
export type NotesEvent =
  | { readonly type: "notesLoading" }
  | { readonly type: "notesLoaded"; readonly notes: readonly Note[] }
  | { readonly type: "notesSaving" }
  | { readonly type: "noteCreated"; readonly note: Note }
  | { readonly type: "noteUpdated"; readonly note: Note }
  | { readonly type: "noteDeleted"; readonly id: string }
  | { readonly type: "notesFailed"; readonly message: string };
