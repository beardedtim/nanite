import { Stack, Text } from "@chakra-ui/react";
import { PreviewCard } from "./PreviewCard";

const results = [
  {
    title: "Human pride and the grace of God",
    by: "John Cassian, Conferences",
  },
  { title: "Cells in the mountains", by: "Athanasius, Life of Antony" },
];

/**
 * A static picture of Search for Home: a search for "grace" and its first
 * two results. A drawing, not the feature: no field, button or link.
 */
export function SearchPreview() {
  return (
    <Stack gap="4">
      <PreviewCard>
        <Text>grace</Text>
      </PreviewCard>
      <Stack gap="3">
        {results.map((result) => (
          <Stack gap="0.5" key={result.title}>
            <Text fontWeight="semibold">{result.title}</Text>
            <Text color="fg.muted" fontSize="sm">
              {result.by}
            </Text>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
