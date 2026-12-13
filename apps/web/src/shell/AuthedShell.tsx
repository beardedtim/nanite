import { Alert, Button } from "@chakra-ui/react";
import type { SectionId } from "@nanite/use-cases";
import type { ReactNode } from "react";
import { NotFoundScreen } from "../screens/not-found/NotFoundScreen";
import { sectionLinks } from "../sections";
import { useManifestStore } from "../state/manifestStoreContext";
import { useSessionStore } from "../state/sessionStoreContext";
import { LoadingScreen } from "./LoadingScreen";
import { PublicShell } from "./PublicShell";
import { ScreenFrame } from "./ScreenFrame";
import { ShellLayout } from "./ShellLayout";
import { SignInPrompt } from "./SignInPrompt";

interface AuthedShellProps {
  /** The Section this page belongs to; the Manifest must list it. */
  section: SectionId;
  children: ReactNode;
}

/**
 * The shell around pages that need sign-in. It shows its page only once the
 * User is signed in and their Manifest lists the page's Section:
 *
 * - while the Session is checked or completed, or the Manifest loads: the
 *   loading screen, with no header;
 * - signed out (or leaving to sign in, or after a failed sign-in): the public
 *   shell around a prompt to sign in;
 * - the Manifest failed: the header and its error, with Try again;
 * - the Manifest leaves the Section out: the header and Not found.
 */
export function AuthedShell({ section, children }: AuthedShellProps) {
  const session = useSessionStore().state;
  const { state: manifest, retry } = useManifestStore();

  switch (session.status) {
    case "checking":
    case "completing":
      return <LoadingScreen />;
    case "signedOut":
    case "redirecting":
    case "failed":
      return (
        <PublicShell>
          <SignInPrompt label={sectionLinks[section].label} />
        </PublicShell>
      );
    case "signedIn":
      break;
    default:
      return session.status satisfies never;
  }

  switch (manifest.status) {
    case "idle":
    case "loading":
      return <LoadingScreen />;
    case "failed":
      return (
        <ShellLayout>
          <Alert.Root
            m={{ base: "4", md: "8" }}
            role="alert"
            status="error"
            w="auto"
          >
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Title>{manifest.error}</Alert.Title>
            </Alert.Content>
            <Button onClick={retry} size="sm">
              Try again
            </Button>
          </Alert.Root>
        </ShellLayout>
      );
    case "loaded":
      return (
        <ShellLayout>
          {manifest.manifest?.sections.includes(section) === true ? (
            <ScreenFrame>{children}</ScreenFrame>
          ) : (
            <NotFoundScreen />
          )}
        </ShellLayout>
      );
    default:
      return manifest.status satisfies never;
  }
}
