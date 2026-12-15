import { Alert, Button, HStack, Text } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { useAccount, useAccountActions } from "./AccountContext";

/**
 * Shown when the contract breaks its promise to set `error` or `userName`,
 * so the alert is never silent and the name is never an empty line.
 */
const fallbackError = "Signing in didn't work. Try again.";
const fallbackName = "Signed in";

/** Labels the feature, so assistive tech can find it as one group. */
function AccountGroup({ children }: { readonly children: ReactNode }) {
  return (
    <HStack aria-label="Account" gap="3" role="group">
      {children}
    </HStack>
  );
}

/**
 * Who the User is signed in as, with the button to sign in or out. Compact,
 * so it fits in a header row. Styled with Chakra, so it must render inside
 * `UiProvider` from @nanite/components.
 */
export function Account() {
  const { status, userName, error } = useAccount();
  const { signIn, signOut } = useAccountActions();

  switch (status) {
    case "checking":
    case "completing":
      return null;
    case "signedOut":
      return (
        <AccountGroup>
          <Button onClick={signIn} size="sm" variant="outline">
            Sign in
          </Button>
        </AccountGroup>
      );
    case "redirecting":
      return (
        <AccountGroup>
          <Button disabled size="sm" variant="outline">
            Signing in…
          </Button>
        </AccountGroup>
      );
    case "signedIn":
      return (
        <AccountGroup>
          <Text color="fg.muted" fontSize="sm" fontWeight="medium">
            {userName || fallbackName}
          </Text>
          <Button onClick={signOut} size="sm" variant="outline">
            Sign out
          </Button>
        </AccountGroup>
      );
    case "failed":
      return (
        <AccountGroup>
          <Alert.Root py="1.5" role="alert" size="sm" status="error" w="auto">
            <Alert.Indicator />
            <Alert.Title>{error || fallbackError}</Alert.Title>
          </Alert.Root>
          <Button onClick={signIn} size="sm" variant="outline">
            Sign in
          </Button>
        </AccountGroup>
      );
    default:
      return status satisfies never;
  }
}
