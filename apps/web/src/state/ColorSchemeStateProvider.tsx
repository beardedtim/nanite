import {
  type AppearancePreferences,
  type ColorScheme,
  otherColorScheme,
  resolveColorScheme,
  type SystemAppearance,
} from "@nanite/use-cases";
import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  type ColorSchemeStore,
  ColorSchemeStoreContext,
} from "./colorSchemeStoreContext";

interface ColorSchemeStateProviderProps {
  /** Fixed for the provider's lifetime: the first ones are kept. */
  readonly preferences: AppearancePreferences;
  readonly system: SystemAppearance;
  readonly children: ReactNode;
}

/**
 * Holds the app's Color Scheme and draws the page in it.
 *
 * - Until the User chooses, it follows the system, live: changing the OS
 *   setting changes the app.
 * - Toggling keeps the choice in `preferences`, so the next visit opens in
 *   it. If it cannot be kept (storage blocked), the choice still holds for
 *   this visit: a theme is not worth an error message.
 * - The Color Scheme is drawn by the `dark` or `light` class on `<html>`,
 *   which the theme's dark values follow. It is set before paint, so the
 *   page does not flash the wrong way after a toggle.
 */
export function ColorSchemeStateProvider({
  preferences,
  system,
  children,
}: ColorSchemeStateProviderProps) {
  const [ports] = useState(() => ({ preferences, system }));
  const [chosen, setChosen] = useState<ColorScheme | undefined>(() => {
    const loaded = ports.preferences.load();
    return loaded.ok ? loaded.value : undefined;
  });
  const systemPrefersDark = useSyncExternalStore(
    ports.system.subscribe,
    ports.system.prefersDark,
  );
  const colorScheme = resolveColorScheme(chosen, systemPrefersDark);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.add(colorScheme);
    return () => {
      root.classList.remove(colorScheme);
    };
  }, [colorScheme]);

  const toggle = useCallback(() => {
    const next = otherColorScheme(colorScheme);
    setChosen(next);
    // A failure only means the choice lasts for this visit alone.
    ports.preferences.save(next);
  }, [colorScheme, ports]);

  const store = useMemo<ColorSchemeStore>(
    () => ({ colorScheme, toggle }),
    [colorScheme, toggle],
  );

  return (
    <ColorSchemeStoreContext value={store}>{children}</ColorSchemeStoreContext>
  );
}
