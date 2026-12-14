import { Box, Grid, Heading, Stack, Text } from "@chakra-ui/react";
import type { ReactNode } from "react";

interface FeatureSectionProps {
  readonly heading: string;
  readonly description: string;
  /** A static picture of the feature; hidden from assistive tech. */
  readonly preview: ReactNode;
}

/**
 * One of Home's features: what it is for beside a picture of it, stacked
 * below `md`. The picture is `aria-hidden` and holds nothing to act on, so
 * the paragraph alone tells a screen reader user the same thing.
 */
export function FeatureSection({
  heading,
  description,
  preview,
}: FeatureSectionProps) {
  return (
    <Grid
      alignItems="center"
      as="section"
      borderColor="border.muted"
      borderTopWidth="1px"
      gap={{ base: "5", md: "10" }}
      paddingBlock={{ base: "8", md: "10" }}
      templateColumns={{ base: "1fr", md: "minmax(0, 2fr) minmax(0, 3fr)" }}
    >
      <Stack gap="3">
        <Heading as="h2" fontSize={{ base: "xl", md: "2xl" }}>
          {heading}
        </Heading>
        <Text color="fg.muted" fontSize={{ base: "md", md: "lg" }}>
          {description}
        </Text>
      </Stack>
      <Box
        aria-hidden="true"
        bg="bg.subtle"
        borderColor="border.muted"
        borderRadius="l3"
        borderWidth="1.5px"
        padding={{ base: "4", md: "5" }}
      >
        {preview}
      </Box>
    </Grid>
  );
}
