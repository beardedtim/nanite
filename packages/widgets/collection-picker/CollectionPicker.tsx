import { Button, Flex, Text, VisuallyHidden } from "@chakra-ui/react";
import type { Collection } from "@nanite/use-cases";
import { useCallback, useId } from "react";
import {
  useCollectionPicker,
  useCollectionPickerActions,
} from "./CollectionPickerContext";

/** One Collection: a toggle button, pressed while the Search covers it. */
function CollectionToggle({
  collection,
  pressed,
  locked,
  lockedHintId,
  add,
  remove,
}: {
  readonly collection: Collection;
  readonly pressed: boolean;
  readonly locked: boolean;
  readonly lockedHintId: string;
  readonly add: (collectionId: string) => void;
  readonly remove: (collectionId: string) => void;
}) {
  const handleClick = useCallback(() => {
    if (locked) {
      return;
    }
    if (pressed) {
      remove(collection.id);
    } else {
      add(collection.id);
    }
  }, [add, collection.id, locked, pressed, remove]);

  return (
    <Button
      // Still focusable, so a screen reader hears why it does not untick.
      aria-describedby={locked ? lockedHintId : undefined}
      aria-disabled={locked ? true : undefined}
      aria-pressed={pressed}
      borderRadius="full"
      cursor={locked ? "not-allowed" : undefined}
      onClick={handleClick}
      size="sm"
      title={collection.description}
      variant={pressed ? "solid" : "outline"}
    >
      {collection.label}
    </Button>
  );
}

/**
 * The Collections a Search covers: one toggle each, pressed while chosen.
 * The last one chosen cannot be unticked, as a Search needs one. Hidden when
 * there is only one Collection to search.
 */
export function CollectionPicker() {
  const { collections, chosen } = useCollectionPicker();
  const { add, remove } = useCollectionPickerActions();
  const labelId = useId();
  const lockedHintId = useId();

  if (collections.length <= 1) {
    return null;
  }
  const lastChosen = chosen.length === 1 ? chosen[0] : undefined;
  return (
    <Flex
      align="center"
      aria-labelledby={labelId}
      gap="2"
      role="group"
      wrap="wrap"
    >
      <Text color="fg.muted" fontSize="sm" fontWeight="semibold" id={labelId}>
        Collections
      </Text>
      {collections.map((collection) => (
        <CollectionToggle
          add={add}
          collection={collection}
          key={collection.id}
          locked={collection.id === lastChosen}
          lockedHintId={lockedHintId}
          pressed={chosen.includes(collection.id)}
          remove={remove}
        />
      ))}
      <VisuallyHidden id={lockedHintId}>
        A search needs at least one collection.
      </VisuallyHidden>
    </Flex>
  );
}
