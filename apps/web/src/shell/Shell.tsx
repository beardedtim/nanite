import { Box, Flex } from "@chakra-ui/react";
import {
  Account,
  type AccountContract,
  AccountContext,
  Navigation,
  type NavigationContract,
  NavigationContext,
  type NavigationLink,
} from "@nanite/features";
import { type ReactNode, useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { authCallbackPath } from "../paths";
import { useSessionStore } from "../state/sessionStoreContext";
import { PageErrorBoundary } from "./PageErrorBoundary";

const LINKS: readonly NavigationLink[] = [
  { href: "/", label: "Home" },
  { href: "/notes", label: "Notes" },
  { href: "/assistant", label: "Assistant" },
  { href: "/about", label: "About" },
];

/**
 * Where to come back to after signing in: this page, with its query. From
 * the callback page (after a failed sign-in) it is Home instead, since that
 * URL holds a one-time code that has already been used.
 */
function returnPath(location: string, search: string): string {
  if (location === authCallbackPath) {
    return "/";
  }
  return search === "" ? location : `${location}?${search}`;
}

interface ShellProps {
  children: ReactNode;
}

/**
 * Persistent chrome around every screen. Provides the contracts of the
 * features it renders. A page that fails is caught inside `<main>`, so the
 * navigation and the Account stay usable.
 *
 * The header row is as tall as `Navigation`, which is taller than any of
 * `Account`'s buttons, so the header does not jump when `Account` appears
 * after the Session check. `Account`'s cell carries on `Navigation`'s bottom
 * border and side padding.
 *
 * The page is at least as tall as the viewport, and `<main>` takes the
 * height left below the header, as a flex column. A screen that must fit the
 * viewport (the Assistant) grows into it with `flex="1"` and `minHeight="0"`;
 * other screens grow with their content and the page scrolls as usual.
 */
export function Shell({ children }: ShellProps) {
  const [location, setLocation] = useLocation();
  const search = useSearch();
  const session = useSessionStore();

  const navigation = useMemo<NavigationContract>(
    () => ({
      links: LINKS,
      currentPath: location,
      navigate: (to) => setLocation(to),
    }),
    [location, setLocation],
  );

  const { state, signIn, signOut } = session;
  const account = useMemo<AccountContract>(
    () => ({
      status: state.status,
      userName: state.user?.name,
      error: state.error,
      signIn: () => signIn(returnPath(location, search)),
      signOut,
    }),
    [state, signIn, signOut, location, search],
  );

  return (
    <Flex direction="column" minHeight="100dvh">
      <Flex align="stretch" as="header">
        <Box flex="1" minWidth="0">
          <NavigationContext value={navigation}>
            <Navigation />
          </NavigationContext>
        </Box>
        <Flex align="center" borderBottomWidth="1px" flexShrink="0" px="4">
          <AccountContext value={account}>
            <Account />
          </AccountContext>
        </Flex>
      </Flex>
      <Flex as="main" direction="column" flex="1">
        <PageErrorBoundary location={location}>{children}</PageErrorBoundary>
      </Flex>
    </Flex>
  );
}
