import { Alert, Box, Grid, Stack, Text } from "@chakra-ui/react";
import {
  NoteEditor,
  NoteEditorContext,
  NoteList,
  type NoteListContract,
  NoteListContext,
} from "@nanite/widgets";
import { type ReactNode, useMemo } from "react";
import { useNotes } from "./NotesContext";
import { useNoteDrafts } from "./useNoteDrafts";

function Message({ children }: { readonly children: ReactNode }) {
  return (
    <Text color="fg.muted" role="status">
      {children}
    </Text>
  );
}

/** The user's notes: a list to pick from, and the picked note to edit. */
export function Notes() {
  const {
    notes,
    selectedId,
    selectedNote,
    ready,
    error,
    open,
    create,
    save,
    remove,
  } = useNotes();

  const list = useMemo<NoteListContract>(
    () => ({ notes, selectedId, select: open, create }),
    [notes, selectedId, open, create],
  );
  const ports = useMemo(() => ({ save, remove }), [save, remove]);
  const editor = useNoteDrafts(selectedId, selectedNote, ports);

  let selected: ReactNode = null;
  if (editor !== undefined) {
    selected = (
      <NoteEditorContext value={editor}>
        <NoteEditor />
      </NoteEditorContext>
    );
  } else if (ready) {
    selected = (
      <Message>
        {selectedId === null ? "Select a note" : "Note not found"}
      </Message>
    );
  } else if (error === null) {
    // Until the notes load, a missing note may just not be here yet. If
    // loading failed, the alert says why.
    selected = <Message>Loading notes…</Message>;
  }

  return (
    <Stack gap="4">
      {error === null ? null : (
        <Alert.Root role="alert" status="error">
          <Alert.Indicator />
          <Alert.Title>{error}</Alert.Title>
        </Alert.Root>
      )}
      <Grid gap="6" templateColumns={{ base: "1fr", md: "280px 1fr" }}>
        <NoteListContext value={list}>
          <NoteList />
        </NoteListContext>
        <Box minWidth="0">{selected}</Box>
      </Grid>
    </Stack>
  );
}
