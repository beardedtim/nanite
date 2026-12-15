import { Box, Flex, HStack, Text } from "@chakra-ui/react";
import { useStableActions } from "@nanite/components";
import {
  Account,
  AccountActionsContext,
  type AccountContract,
  AccountContext,
  ColorSchemeActionsContext,
  type ColorSchemeContract,
  ColorSchemeContext,
  ColorSchemeToggle,
  Navigation,
  NavigationActionsContext,
  type NavigationContract,
  NavigationContext,
  type NavigationLink,
} from "@nanite/features";
import { useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { sectionLinks } from "../sections";
import { useColorSchemeStore } from "../state/colorSchemeStoreContext";
import { useManifestStore } from "../state/manifestStoreContext";
import { useSessionStore } from "../state/sessionStoreContext";
import { returnPath } from "./returnPath";

const homeLink: NavigationLink = { href: "/", label: "Home" };
const aboutLink: NavigationLink = { href: "/about", label: "About" };

/**
 * The header of both shells: the wordmark, the Navigation, the Color Scheme
 * toggle and the Account. Provides the contracts of the features it renders.
 *
 * - The links are Home, then the loaded Manifest's Sections in its order,
 *   then About. Until a Manifest has loaded, they are Home and About only.
 * - The Account names the User as the Manifest does once it has loaded, and
 *   as the Session does before that.
 * - The row has a fixed minimum height, taller than any of its controls, so
 *   it does not jump when `Account` appears after the Session check.
 * - On a narrow screen the links drop to a row of their own below, so the
 *   wordmark, the toggle and the Account keep the first.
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
    () => ({ links, currentPath: location }),
    [links, location],
  );
  const navigationActions = useStableActions({
    navigate: (to: string) => setLocation(to),
  });

  const { state, signIn, signOut } = session;
  const userName = manifest?.user.name ?? state.user?.name;
  const account = useMemo<AccountContract>(
    () => ({ status: state.status, userName, error: state.error }),
    [state, userName],
  );
  const accountActions = useStableActions({
    signIn: () => signIn(returnPath(location, search)),
    signOut,
  });

  const { colorScheme, toggle } = useColorSchemeStore();
  const colorSchemeContract = useMemo<ColorSchemeContract>(
    () => ({ colorScheme }),
    [colorScheme],
  );
  const colorSchemeActions = useStableActions({ toggle });

  return (
    <Flex
      align="center"
      as="header"
      borderBottomWidth="1.5px"
      columnGap={{ base: "3", md: "8" }}
      flexWrap="wrap"
      minHeight="16"
      paddingBlock="2"
      paddingInline={{ base: "4", md: "8" }}
      rowGap="2"
    >
      <Text
        flex={{ base: "1", md: "0" }}
        fontFamily="heading"
        fontSize="2xl"
        fontWeight="bold"
        letterSpacing="-0.02em"
      >
        nanite
      </Text>
      <Box
        flex={{ base: "1 0 100%", md: "1" }}
        minWidth="0"
        order={{ base: "1", md: "0" }}
      >
        <NavigationContext value={navigation}>
          <NavigationActionsContext value={navigationActions}>
            <Navigation />
          </NavigationActionsContext>
        </NavigationContext>
      </Box>
      <HStack flexShrink="0" gap="3">
        <ColorSchemeContext value={colorSchemeContract}>
          <ColorSchemeActionsContext value={colorSchemeActions}>
            <ColorSchemeToggle />
          </ColorSchemeActionsContext>
        </ColorSchemeContext>
        <AccountContext value={account}>
          <AccountActionsContext value={accountActions}>
            <Account />
          </AccountActionsContext>
        </AccountContext>
      </HStack>
    </Flex>
  );
}
