import { createContext, use } from "react";

export interface NavigationLink {
  readonly href: string;
  readonly label: string;
}

/** What the Navigation feature needs from its parent. */
export interface NavigationContract {
  readonly links: readonly NavigationLink[];
  readonly currentPath: string;
  readonly navigate: (to: string) => void;
}

export const NavigationContext = createContext<NavigationContract | null>(null);

export function useNavigation(): NavigationContract {
  const value = use(NavigationContext);
  if (value === null) {
    throw new Error(
      "useNavigation must be used inside a <NavigationContext> provider",
    );
  }
  return value;
}
