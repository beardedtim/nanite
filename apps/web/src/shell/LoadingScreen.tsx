import { Center, Text } from "@chakra-ui/react";

/** The whole page, with no header, while a signed-in page cannot show yet. */
export function LoadingScreen() {
  return (
    <Center minHeight="100dvh" p="4">
      <Text color="fg.muted" role="status">
        Loading…
      </Text>
    </Center>
  );
}
