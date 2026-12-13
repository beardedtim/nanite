import { Flex, Text } from "@chakra-ui/react";
import { type ReactNode, Suspense } from "react";
import { useLocation } from "wouter";
import { PageErrorBoundary } from "./PageErrorBoundary";

interface ScreenFrameProps {
  children: ReactNode;
}

/**
 * Where a shell puts its screen inside `<main>`: a centred column with the
 * page's margins, which grows to the height left below the header for a
 * screen that fills it (the Assistant). A screen that fails is caught here,
 * so the header stays usable. A lazy screen shows `Loading…` here, below the
 * header, while its code loads.
 */
export function ScreenFrame({ children }: ScreenFrameProps) {
  const [location] = useLocation();
  return (
    <Flex
      direction="column"
      flex="1"
      marginInline="auto"
      maxWidth="6xl"
      minHeight="0"
      paddingBlock={{ base: "6", md: "10" }}
      paddingInline={{ base: "4", md: "8" }}
      width="full"
    >
      <PageErrorBoundary location={location}>
        <Suspense
          fallback={
            <Text color="fg.muted" role="status">
              Loading…
            </Text>
          }
        >
          {children}
        </Suspense>
      </PageErrorBoundary>
    </Flex>
  );
}
