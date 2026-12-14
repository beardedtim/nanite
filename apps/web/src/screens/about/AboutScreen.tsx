import {
  Link as ChakraLink,
  Heading,
  List,
  Stack,
  Text,
} from "@chakra-ui/react";
import { PageHeading } from "@nanite/components";
import type { ReactNode } from "react";

/**
 * A link to another site. It opens in a new tab, as `Markdown`'s links do:
 * loading another page in this tab would lose the app's in-memory state,
 * such as a Conversation in progress.
 */
function ExternalLink({
  href,
  children,
}: {
  readonly href: string;
  readonly children: ReactNode;
}) {
  return (
    <ChakraLink
      href={href}
      rel="noopener noreferrer"
      target="_blank"
      textDecoration="underline"
      textDecorationColor="sage.fg"
      textUnderlineOffset="3px"
    >
      {children}
    </ChakraLink>
  );
}

/** One of About's sections: a heading and its paragraphs. */
function AboutSection({
  heading,
  children,
}: {
  readonly heading: string;
  readonly children: ReactNode;
}) {
  return (
    <Stack as="section" gap="3">
      <Heading as="h2" fontSize={{ base: "xl", md: "2xl" }} marginTop="4">
        {heading}
      </Heading>
      {children}
    </Stack>
  );
}

/**
 * What nanite is, where its texts come from, how the Assistant and Notes
 * work, and who makes it: one reading column, about 65 characters wide.
 */
export function AboutScreen() {
  return (
    <Stack fontSize={{ base: "md", md: "lg" }} gap="5" maxWidth="65ch">
      {/* The heading brings its own space below it. */}
      <div>
        <PageHeading>About</PageHeading>
        <Text fontSize={{ base: "lg", md: "xl" }}>
          nanite is a place to study the writings of the early Church: search
          them, ask about them, and keep notes as you read.
        </Text>
      </div>
      <AboutSection heading="The library">
        <Text>
          The passages come from the English translations of the Fathers
          published between 1885 and 1900 and now in the public domain: the
          Ante-Nicene Fathers, and both series of the Nicene and Post-Nicene
          Fathers edited by Philip Schaff. Each is copied word for word from the{" "}
          <ExternalLink href="https://ccel.org">
            Christian Classics Ethereal Library
          </ExternalLink>
          , old spellings included, and says where in those volumes it comes
          from.
        </Text>
        <Text>For now the library is a small selection, from three eras:</Text>
        <List.Root gap="1" paddingInlineStart="6">
          <List.Item>Apostolic Fathers (to c. 150)</List.Item>
          <List.Item>Ante-Nicene (c. 150–325)</List.Item>
          <List.Item>
            Nicene and Post-Nicene (325–451), including the Desert Fathers of
            Egypt
          </List.Item>
        </List.Root>
      </AboutSection>
      <AboutSection heading="The Assistant">
        <Text>
          The Assistant explains what an author taught, compares authors, and
          points to where they wrote it. When you want to read the texts, it
          opens a search beside your conversation. It does not see what that
          search finds, and it is told never to invent a quotation, so treat its
          answers as a guide and the passages as the source.
        </Text>
      </AboutSection>
      <AboutSection heading="Your notes">
        <Text>
          Notes are saved in this browser, on this device, and are not sent
          anywhere. Another browser or device will not see them.
        </Text>
      </AboutSection>
      <AboutSection heading="Who makes it">
        <Text>
          nanite is made by Tim Roberts, working with coding agents. Tim teaches
          how to build software that way at{" "}
          <ExternalLink href="https://productward.com">
            ProductWard
          </ExternalLink>
          .
        </Text>
      </AboutSection>
    </Stack>
  );
}
