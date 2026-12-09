import { ChakraProvider, defaultSystem } from "@chakra-ui/react";
import type { ReactNode } from "react";

export interface UiProviderProps {
  children: ReactNode;
}

/**
 * Sets up Chakra once for the whole tree. Apps render inside it, and so do
 * widget and feature tests. Light mode only, so there is no colour-mode
 * provider.
 */
export function UiProvider({ children }: UiProviderProps) {
  return <ChakraProvider value={defaultSystem}>{children}</ChakraProvider>;
}
