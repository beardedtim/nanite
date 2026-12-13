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
import { useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { sectionLinks } from "../sections";
import { useManifestStore } from "../state/manifestStoreContext";
import { useSessionStore } from "../state/sessionStoreContext";
import { returnPath } from "./returnPath";

const homeLink: NavigationLink = { href: "/", label: "Home" };
const aboutLink: NavigationLink = { href: "/about", label: "About" };

/**
 * The header row of both shells: the Navigation and the Account. Provides
 * the contracts of the features it renders.
 *
 * - The links are Home, then the loaded Manifest's Sections in its order,
 *   then About. Until a Manifest has loaded, they are Home and About only.
 * - The Account names the User as the Manifest does once it has loaded, and
 *   as the Session does before that.
 * - The row is as tall as `Navigation`, which is taller than any of
 *   `Account`'s buttons, so it does not jump when `Account` appears after the
 *   Session check. `Account`'s cell carries on `Navigation`'s bottom border
 *   and side padding.
 */
export function Header() {
  const [location, setLocation] = useLocation();
  const search = useSearch();
  const session = useSessionStore();
  const { manifest } = useManifestStore().state;

  const links = useMemo<readonly NavigationLink[]>(
    () => [
      homeLink,
      ...(manifest?.sections ?? []).map((section) => sectionLinks[section]),
      aboutLink,
    ],
    [manifest],
  );
  const navigation = useMemo<NavigationContract>(
    () => ({
      links,
      currentPath: location,
      navigate: (to) => setLocation(to),
    }),
    [links, location, setLocation],
  );

  const { state, signIn, signOut } = session;
  const userName = manifest?.user.name ?? state.user?.name;
  const account = useMemo<AccountContract>(
    () => ({
      status: state.status,
      userName,
      error: state.error,
      signIn: () => signIn(returnPath(location, search)),
      signOut,
    }),
    [state, userName, signIn, signOut, location, search],
  );

  return (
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
  );
}
