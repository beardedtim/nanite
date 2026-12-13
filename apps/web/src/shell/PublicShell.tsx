import type { ReactNode } from "react";
import { ScreenFrame } from "./ScreenFrame";
import { ShellLayout } from "./ShellLayout";

interface PublicShellProps {
  children: ReactNode;
}

/**
 * The shell around pages anyone may open: the header and `<main>`. It never
 * waits for the Session or the Manifest; the header shows Section links once
 * a Manifest has loaded.
 */
export function PublicShell({ children }: PublicShellProps) {
  return (
    <ShellLayout>
      <ScreenFrame>{children}</ScreenFrame>
    </ShellLayout>
  );
}
