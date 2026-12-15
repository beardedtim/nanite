import { Button, Field, HStack, Input, Stack, Text } from "@chakra-ui/react";
import { ConfirmDialog, RichTextEditor } from "@nanite/components";
import { type ChangeEvent, useCallback, useState } from "react";
import {
  type NoteEditorStatus,
  useNoteEditor,
  useNoteEditorActions,
} from "./NoteEditorContext";

// "Not saved" rather than nothing on error: the parent shows what went wrong,
// but the user should still see that this draft is not stored.
const statusText: Record<NoteEditorStatus, string> = {
  saved: "Saved",
  saving: "Saving…",
  error: "Not saved",
};

/** Edits one note's title and body, and deletes it once the user confirms. */
export function NoteEditor() {
  const { note, status } = useNoteEditor();
  const { change, remove } = useNoteEditorActions();
  // Remember which note the user asked to delete. If the parent swaps in
  // another note, the dialog closes, so confirming can never delete it.
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const confirming = confirmingId === note.id;

  const handleTitle = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      change({ title: event.currentTarget.value });
    },
    [change],
  );
  const handleBody = useCallback(
    (body: string) => {
      change({ body });
    },
    [change],
  );
  const handleDelete = useCallback(() => {
    setConfirmingId(note.id);
  }, [note.id]);
  const handleConfirm = useCallback(() => {
    setConfirmingId(null);
    remove();
  }, [remove]);
  const handleCancel = useCallback(() => {
    setConfirmingId(null);
  }, []);

  return (
    <Stack gap="4">
      <HStack justifyContent="space-between">
        {/* Always rendered, so screen readers announce each change. */}
        <Text color="fg.muted" fontSize="sm" role="status">
          {statusText[status]}
        </Text>
        <Button
          colorPalette="red"
          onClick={handleDelete}
          size="sm"
          variant="outline"
        >
          Delete
        </Button>
      </HStack>
      <Field.Root>
        <Field.Label>Title</Field.Label>
        <Input
          fontFamily="heading"
          fontSize="xl"
          fontWeight="bold"
          onChange={handleTitle}
          placeholder="Untitled"
          size="xl"
          value={note.title}
        />
      </Field.Root>
      {/* A new key per note gives each note its own editor document. */}
      <RichTextEditor
        key={note.id}
        label="Body"
        onChange={handleBody}
        value={note.body}
      />
      <ConfirmDialog
        confirmLabel="Delete"
        description="This cannot be undone."
        onCancel={handleCancel}
        onConfirm={handleConfirm}
        open={confirming}
        title="Delete this note?"
      />
    </Stack>
  );
}
