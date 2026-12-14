import { Stack, Text } from "@chakra-ui/react";
import { PreviewCard } from "./PreviewCard";

/**
 * A static picture of Notes for Home: one note, as the User might have
 * written it while reading. A drawing, not the feature: no editor.
 */
export function NotesPreview() {
  return (
    <PreviewCard>
      <Stack gap="2">
        <Text fontFamily="heading" fontSize="lg" fontWeight="semibold">
          On restlessness
        </Text>
        <Text>
          Our hearts are restless till they find rest in Thee. (Confessions, bk.
          1, ch. 1)
        </Text>
      </Stack>
    </PreviewCard>
  );
}
