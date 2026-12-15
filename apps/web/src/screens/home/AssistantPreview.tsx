import { Box, Stack, Text } from "@chakra-ui/react";
import type { FeatureCallSummary } from "@nanite/features";
import { FeatureCallCard } from "@nanite/widgets";
import type { ReactNode } from "react";
import { PreviewCard } from "./PreviewCard";

/** The Search the drawn Reply opened, as the Transcript's card says it. */
const restlessHeart: FeatureCallSummary = {
  title: "Opened Search",
  details: [{ label: "Query", value: "“restless heart”" }],
  groups: [
    {
      heading: "Christian Classics Ethereal Library",
      details: [{ label: "Author", value: "Augustine" }],
    },
  ],
};

/** A Message, labelled with who wrote it. */
function Said({
  who,
  children,
}: {
  readonly who: string;
  readonly children: ReactNode;
}) {
  return (
    <Stack gap="1">
      <Text color="fg.muted" fontSize="xs" fontWeight="semibold">
        {who}
      </Text>
      <Text>{children}</Text>
    </Stack>
  );
}

/**
 * A static picture of the Assistant for Home: a question, its answer, and
 * the Search it opened. A drawing, not the feature: no field or button.
 */
export function AssistantPreview() {
  return (
    <Stack gap="4">
      <Box alignSelf="flex-end" maxWidth="85%">
        <PreviewCard>
          <Said who="User">
            Where does Augustine say our hearts are restless?
          </Said>
        </PreviewCard>
      </Box>
      <Stack gap="1">
        <Said who="Assistant">
          In the first chapter of his Confessions. I've opened a search so you
          can read it.
        </Said>
        {/* The Transcript's own card for a Search the Assistant opened. */}
        <FeatureCallCard summary={restlessHeart} />
      </Stack>
    </Stack>
  );
}
