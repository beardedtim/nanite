import { Flex } from "@chakra-ui/react";
import {
  Navigation,
  type NavigationContract,
  NavigationContext,
  type NavigationLink,
} from "@nanite/features";
import { type ReactNode, useMemo } from "react";
import { useLocation } from "wouter";
import { PageErrorBoundary } from "./PageErrorBoundary";

const LINKS: readonly NavigationLink[] = [
  { href: "/", label: "Home" },
  { href: "/notes", label: "Notes" },
  { href: "/assistant", label: "Assistant" },
  { href: "/about", label: "About" },
];

interface ShellProps {
  children: ReactNode;
}

/**
 * Persistent chrome around every screen. Provides the contracts of the
 * features it renders. A page that fails is caught inside `<main>`, so the
 * navigation stays usable.
 *
 * The page is at least as tall as the viewport, and `<main>` takes the
 * height left below the header, as a flex column. A screen that must fit the
 * viewport (the Assistant) grows into it with `flex="1"` and `minHeight="0"`;
 * other screens grow with their content and the page scrolls as usual.
 */
export function Shell({ children }: ShellProps) {
  const [location, setLocation] = useLocation();

  const navigation = useMemo<NavigationContract>(
    () => ({
      links: LINKS,
      currentPath: location,
      navigate: (to) => setLocation(to),
    }),
    [location, setLocation],
  );

  return (
    <Flex direction="column" minHeight="100dvh">
      <header>
        <NavigationContext value={navigation}>
          <Navigation />
        </NavigationContext>
      </header>
      <Flex as="main" direction="column" flex="1">
        <PageErrorBoundary location={location}>{children}</PageErrorBoundary>
      </Flex>
    </Flex>
  );
}
