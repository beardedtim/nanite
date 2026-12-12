import { Link as ChakraLink } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useSessionStore } from "../../state/sessionStoreContext";

/**
 * Where the sign-in page sends the User back. Finishes signing in once, then
 * goes to the page they started on, replacing this URL so its one-time code
 * leaves the history. If signing in failed, it says so and links home; the
 * header's Account shows the error itself, with Sign in to try again.
 */
export function AuthCallbackScreen() {
  const { state, completeSignIn } = useSessionStore();
  const [, navigate] = useLocation();
  // Set once signing in has settled: the path to go to next.
  const [returnTo, setReturnTo] = useState<string | undefined>(undefined);

  // StrictMode runs effects twice on mount, on the same instance, so the ref
  // survives and the second run finds the callback already being handled.
  const started = useRef<boolean>(false);
  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;
    void completeSignIn().then(setReturnTo);
  }, [completeSignIn]);

  // A failure also resolves a path (home), so success is read from the state.
  const signedIn = returnTo !== undefined && state.status === "signedIn";
  useEffect(() => {
    if (signedIn) {
      navigate(returnTo, { replace: true });
    }
  }, [signedIn, returnTo, navigate]);

  if (returnTo !== undefined && state.status === "failed") {
    return (
      <>
        <h1>Signing in didn't work</h1>
        <p>Use Sign in at the top of the page to try again.</p>
        <ChakraLink asChild variant="underline">
          <Link href="/">Go to Home</Link>
        </ChakraLink>
      </>
    );
  }
  return <p role="status">Signing in…</p>;
}
