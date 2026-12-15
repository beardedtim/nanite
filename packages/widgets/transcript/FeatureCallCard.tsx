import { Box, chakra, Stack, Text } from "@chakra-ui/react";
import { useId } from "react";
import type {
  FeatureCallDetail,
  FeatureCallGroup,
  FeatureCallSummary,
} from "./TranscriptContext";

/** Details as label and value pairs, the labels in a column of their own. */
function Details({
  details,
}: {
  readonly details: readonly FeatureCallDetail[];
}) {
  return (
    <chakra.dl
      columnGap="4"
      display="grid"
      gridTemplateColumns="max-content minmax(0, 1fr)"
      rowGap="1"
    >
      {details.map(({ label, value }) => (
        // A label may repeat, so the pair's place keys it; details never reorder.
        <Box display="contents" key={`${label}:${value}`}>
          <chakra.dt color="fg.muted">{label}</chakra.dt>
          <chakra.dd overflowWrap="anywhere">{value}</chakra.dd>
        </Box>
      ))}
    </chakra.dl>
  );
}

/** One group of details, named by its heading. */
function Group({ group }: { readonly group: FeatureCallGroup }) {
  const headingId = useId();
  return (
    <Stack aria-labelledby={headingId} gap="1" role="group">
      <Text fontWeight="medium" id={headingId}>
        {group.heading}
      </Text>
      {group.details.length === 0 ? null : <Details details={group.details} />}
    </Stack>
  );
}

/**
 * A Feature Call as a card, named by what it did (`Opened Search`): what it
 * was made with, each under its label, then its groups, such as each
 * Collection a Search covers with its Filters.
 */
export function FeatureCallCard({
  summary,
}: {
  readonly summary: FeatureCallSummary;
}) {
  const titleId = useId();
  return (
    <Stack
      alignSelf="flex-start"
      aria-labelledby={titleId}
      bg="bg.subtle"
      borderColor="border"
      borderRadius="l2"
      borderWidth="1px"
      fontSize="sm"
      gap="2"
      marginBlock="1"
      maxWidth="full"
      minWidth={{ base: "full", sm: "xs" }}
      paddingBlock="2.5"
      paddingInline="3"
      role="group"
    >
      <Text color="fg.muted" fontWeight="semibold" id={titleId}>
        {summary.title}
      </Text>
      {summary.details.length === 0 ? null : (
        <Details details={summary.details} />
      )}
      {summary.groups.map((group) => (
        <Box
          borderColor="border"
          borderTopWidth="1px"
          key={group.heading}
          paddingTop="2"
        >
          <Group group={group} />
        </Box>
      ))}
    </Stack>
  );
}
