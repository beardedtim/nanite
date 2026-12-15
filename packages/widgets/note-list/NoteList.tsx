import { Button, List, Stack, Text } from "@chakra-ui/react";
import { type MouseEvent, useCallback } from "react";
import { useNoteList, useNoteListActions } from "./NoteListContext";

/**
 * The user's notes, with the selected one filled in the accent, and a way to
 * start a new one. Rows are buttons, not links: the widget knows no URLs, so selecting is
 * an action it hands to its parent. `aria-current="true"` marks the current
 * item in a set, as `"page"` would for links.
 */
export function NoteList() {
  const { notes, selectedId } = useNoteList();
  const { select, create } = useNoteListActions();

  // One handler for every row: each button carries its note's ID as its value.
  const handleSelect = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      select(event.currentTarget.value);
    },
    [select],
  );

  return (
    <Stack aria-label="Notes" as="nav" gap="3">
      {/* Outline, so the accent fill means only "the open note". */}
      <Button onClick={create} variant="outline">
        New note
      </Button>
      {notes.length === 0 ? (
        <Text color="fg.muted">No notes yet</Text>
      ) : (
        // Safari drops list semantics when list-style is none; say it twice.
        <List.Root gap="1" listStyleType="none" role="list">
          {notes.map((note) => {
            const selected = note.id === selectedId;
            return (
              <List.Item key={note.id}>
                <Button
                  aria-current={selected ? "true" : undefined}
                  borderColor={selected ? "sage.border" : "transparent"}
                  borderWidth="1.5px"
                  colorPalette={selected ? "sage" : undefined}
                  fontWeight={selected ? "semibold" : "medium"}
                  justifyContent="flex-start"
                  onClick={handleSelect}
                  value={note.id}
                  variant={selected ? "solid" : "ghost"}
                  width="full"
                >
                  <Text as="span" truncate>
                    {note.title}
                  </Text>
                </Button>
              </List.Item>
            );
          })}
        </List.Root>
      )}
    </Stack>
  );
}
