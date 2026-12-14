import { Button } from "@chakra-ui/react";
import { useCallback } from "react";
import { Link } from "wouter";
import { useSessionStore } from "../../state/sessionStoreContext";

/**
 * Home's one call to action, and the only element on Home with the hard
 * shadow. Signed out, it signs in and comes back to Search; signed in, it
 * goes to Search. While the Session is checking or signing in it shows
 * nothing: the Header's Account already shows progress.
 */
export function HomeCallToAction() {
  const { state, signIn } = useSessionStore();
  const signInToSearch = useCallback(() => {
    signIn("/search");
  }, [signIn]);
  switch (state.status) {
    case "signedOut":
    case "failed":
      return (
        <Button
          alignSelf="flex-start"
          boxShadow="hard"
          onClick={signInToSearch}
          size="lg"
        >
          Sign in to start reading
        </Button>
      );
    case "signedIn":
      return (
        <Button alignSelf="flex-start" asChild boxShadow="hard" size="lg">
          <Link href="/search">Search the Fathers</Link>
        </Button>
      );
    case "checking":
    case "redirecting":
    case "completing":
      return null;
    default:
      state.status satisfies never;
      return null;
  }
}
