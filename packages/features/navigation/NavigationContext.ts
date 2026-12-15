import { createContext, use } from "react";

export interface NavigationLink {
  readonly href: string;
  readonly label: string;
}

/** What the Navigation feature needs from its parent. */
export interface NavigationContract {
  readonly links: readonly NavigationLink[];
  readonly currentPath: string;
}

/** What the Navigation feature asks its parent to do. */
export interface NavigationActions {
  readonly navigate: (to: string) => void;
}

export const NavigationContext = createContext<NavigationContract | null>(null);
export const NavigationActionsContext = createContext<NavigationActions | null>(
  null,
);

export function useNavigation(): NavigationContract {
  const value = use(NavigationContext);
  if (value === null) {
    throw new Error(
      "useNavigation must be used inside a <NavigationContext> provider",
    );
  }
  return value;
}

export function useNavigationActions(): NavigationActions {
  const value = use(NavigationActionsContext);
  if (value === null) {
    throw new Error(
      "useNavigationActions must be used inside a <NavigationActionsContext> provider",
    );
  }
  return value;
}
