import { Box } from "@chakra-ui/react";
import type { ReactNode } from "react";

/** A drawn card in Home's previews, like the panels the features use. */
export function PreviewCard({ children }: { readonly children: ReactNode }) {
  return (
    <Box
      bg="bg.panel"
      borderColor="border"
      borderRadius="l2"
      borderWidth="1.5px"
      paddingBlock="3"
      paddingInline="4"
    >
      {children}
    </Box>
  );
}
