import type { ReactNode } from "react";
import { Link } from "wouter";

interface ShellProps {
  children: ReactNode;
}

/** Persistent chrome around every screen. */
export function Shell({ children }: ShellProps) {
  return (
    <>
      <header>
        <nav>
          <Link href="/">Home</Link> <Link href="/about">About</Link>
        </nav>
      </header>
      <main>{children}</main>
    </>
  );
}
