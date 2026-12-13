import { Button, Stack, Text } from "@chakra-ui/react";
import { PageHeading } from "@nanite/components";
import { useCallback } from "react";
import { useLocation, useSearch } from "wouter";
import { useSessionStore } from "../state/sessionStoreContext";
import { returnPath } from "./returnPath";

interface SignInPromptProps {
  /** What the page is called, as in "Sign in to open Notes." */
  label: string;
}

/**
 * What a signed-in page shows a User who is not signed in: a Sign in that
 * comes back to this URL. While the browser leaves for the sign-in page, the
 * button stays, disabled, reading "Signing in…".
 */
export function SignInPrompt({ label }: SignInPromptProps) {
  const [location] = useLocation();
  const search = useSearch();
  const { state, signIn } = useSessionStore();
  const redirecting = state.status === "redirecting";
  const signInHere = useCallback(
    () => signIn(returnPath(location, search)),
    [signIn, location, search],
  );

  return (
    <Stack align="start" gap="4">
      <PageHeading>Sign in to continue</PageHeading>
      <Text fontSize="lg">Sign in to open {label}.</Text>
      <Button disabled={redirecting} onClick={signInHere}>
        {redirecting ? "Signing in…" : "Sign in"}
      </Button>
    </Stack>
  );
}
