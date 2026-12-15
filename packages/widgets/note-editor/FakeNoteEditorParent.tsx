import { useMemo, useState } from "react";
import { NoteEditor } from "./NoteEditor";
import {
  type NoteDraft,
  type NoteDraftPatch,
  type NoteEditorActions,
  NoteEditorActionsContext,
  type NoteEditorContract,
  NoteEditorContext,
  type NoteEditorStatus,
} from "./NoteEditorContext";

/** What the widget asked its parent to do, in order. */
export type NoteEditorCall =
  readonly ["change", NoteDraftPatch] | readonly ["remove"];

export interface FakeNoteEditorParentProps {
  readonly calls: NoteEditorCall[];
  readonly note: NoteDraft;
  readonly status: NoteEditorStatus;
}

/**
 * Test support, not exported from the package: a fake parent that holds the
 * draft like a real one does, so the controlled title input behaves as it
 * would in the app. It records every action the widget calls into `calls`.
 */
export function FakeNoteEditorParent({
  calls,
  note,
  status,
}: FakeNoteEditorParentProps) {
  const [draft, setDraft] = useState(note);
  // A new `note` from the test swaps the open note, as a real parent does
  // when the user picks another one.
  const [shownNote, setShownNote] = useState(note);
  if (note !== shownNote) {
    setShownNote(note);
    setDraft(note);
  }
  const contract = useMemo<NoteEditorContract>(
    () => ({ note: draft, status }),
    [draft, status],
  );
  const actions = useMemo<NoteEditorActions>(
    () => ({
      change: (patch) => {
        calls.push(["change", patch]);
        setDraft((current) => ({ ...current, ...patch }));
      },
      remove: () => {
        calls.push(["remove"]);
      },
    }),
    [calls],
  );
  return (
    <NoteEditorContext value={contract}>
      <NoteEditorActionsContext value={actions}>
        <NoteEditor />
      </NoteEditorActionsContext>
    </NoteEditorContext>
  );
}
