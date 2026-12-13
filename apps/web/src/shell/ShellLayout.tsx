import { Flex } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { Header } from "./Header";

interface ShellLayoutProps {
  /** What goes in `<main>`, below the header. */
  children: ReactNode;
}

/**
 * The page both shells share: the header, then `<main>`.
 *
 * The page is at least as tall as the viewport, and `<main>` takes the
 * height left below the header, as a flex column. A screen that must fit the
 * viewport (the Assistant) grows into it with `flex="1"` and `minHeight="0"`;
 * other screens grow with their content and the page scrolls as usual.
 */
export function ShellLayout({ children }: ShellLayoutProps) {
  return (
    <Flex direction="column" minHeight="100dvh">
      <Header />
      <Flex as="main" direction="column" flex="1">
        {children}
      </Flex>
    </Flex>
  );
}
