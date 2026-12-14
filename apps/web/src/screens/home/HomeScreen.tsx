import { Grid, Link as ChakraLink, Stack, Text } from "@chakra-ui/react";
import { PageHeading } from "@nanite/components";
import { Link } from "wouter";
import { FeaturedPassage } from "./FeaturedPassage";
import { AssistantPreview } from "./AssistantPreview";
import { FeatureSection } from "./FeatureSection";
import { HomeCallToAction } from "./HomeCallToAction";
import { NotesPreview } from "./NotesPreview";
import { SearchPreview } from "./SearchPreview";

/**
 * The first page a visitor sees: what nanite is, one call to action, and a
 * passage from the library, then a section for each of Search, the
 * Assistant and Notes, and a link to About. The opening sits beside the
 * passage at `lg` and wider, and above it below that.
 */
export function HomeScreen() {
  return (
    <>
      <Grid
        alignItems="center"
        gap={{ base: "10", lg: "16" }}
        paddingBottom={{ base: "10", md: "14" }}
        templateColumns={{ base: "1fr", lg: "minmax(0, 1fr) minmax(0, 1fr)" }}
      >
        <Stack gap="6">
          {/* The heading brings its own space below it. */}
          <div>
            <PageHeading>Read the early Church in its own words</PageHeading>
            <Text fontSize={{ base: "lg", md: "xl" }} maxWidth="34rem">
              nanite brings together passages from the Church Fathers and the
              Desert Fathers, an Assistant that points you to them, and notes
              for what you want to keep.
            </Text>
          </div>
          <HomeCallToAction />
        </Stack>
        <FeaturedPassage />
      </Grid>
      <FeatureSection
        description="Search by word or phrase, then narrow by author, era or tradition. Open any passage to read it whole, with its source."
        heading="Search the Fathers"
        preview={<SearchPreview />}
      />
      <FeatureSection
        description="Ask what an author taught, or where they wrote it. The Assistant answers and opens a search beside your conversation, so you read the passages yourself."
        heading="Ask the Assistant"
        preview={<AssistantPreview />}
      />
      <FeatureSection
        description="Write down what you find as you read. Your notes stay in this browser."
        heading="Keep notes"
        preview={<NotesPreview />}
      />
      <Text
        borderColor="border.muted"
        borderTopWidth="1px"
        paddingTop={{ base: "8", md: "10" }}
      >
        Where the texts come from, and who makes nanite:{" "}
        <ChakraLink asChild fontWeight="semibold" variant="underline">
          <Link href="/about">About nanite</Link>
        </ChakraLink>
      </Text>
    </>
  );
}
