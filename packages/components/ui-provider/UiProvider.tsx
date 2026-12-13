import { ChakraProvider } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { system } from "./theme";

export interface UiProviderProps {
  children: ReactNode;
}

/**
 * Sets up Chakra once for the whole tree, with the Tempered theme. Apps
 * render inside it, and so do widget and feature tests. The theme has light
 * and dark values; dark applies while `<html>` has the `dark` class, which
 * the app sets. Nothing here reads or stores the choice.
 */
export function UiProvider({ children }: UiProviderProps) {
  return <ChakraProvider value={system}>{children}</ChakraProvider>;
}
