import {
  Navigation,
  type NavigationContract,
  NavigationContext,
  type NavigationLink,
} from "@nanite/features";
import { type ReactNode, useMemo } from "react";
import { useLocation } from "wouter";

const LINKS: readonly NavigationLink[] = [
  { href: "/", label: "Home" },
  { href: "/notes", label: "Notes" },
  { href: "/about", label: "About" },
];

interface ShellProps {
  children: ReactNode;
}

/** Persistent chrome around every screen. Provides the contracts of the features it renders. */
export function Shell({ children }: ShellProps) {
  const [location, setLocation] = useLocation();

  const navigation = useMemo<NavigationContract>(
    () => ({
      links: LINKS,
      currentPath: location,
      navigate: (to) => setLocation(to),
    }),
    [location, setLocation],
  );

  return (
    <>
      <header>
        <NavigationContext value={navigation}>
          <Navigation />
        </NavigationContext>
      </header>
      <main>{children}</main>
    </>
  );
}
