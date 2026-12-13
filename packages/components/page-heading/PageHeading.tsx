import { Heading } from "@chakra-ui/react";
import type { ReactNode } from "react";

export interface PageHeadingProps {
  children: ReactNode;
}

/**
 * A page's one `<h1>`, in the display face. Big and tight, so every page
 * opens the same way and the title is the first thing read.
 */
export function PageHeading({ children }: PageHeadingProps) {
  return (
    <Heading
      as="h1"
      fontSize={{ base: "3xl", md: "5xl" }}
      fontWeight="bold"
      letterSpacing="-0.025em"
      lineHeight="1"
      marginBottom={{ base: "5", md: "7" }}
    >
      {children}
    </Heading>
  );
}
