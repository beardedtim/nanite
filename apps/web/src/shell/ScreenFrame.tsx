import { type ReactNode, Suspense } from "react";
import { useLocation } from "wouter";
import { PageErrorBoundary } from "./PageErrorBoundary";

interface ScreenFrameProps {
  children: ReactNode;
}

/**
 * Where a shell puts its screen inside `<main>`. A screen that fails is
 * caught here, so the header stays usable. A lazy screen shows `Loading…`
 * here, below the header, while its code loads.
 */
export function ScreenFrame({ children }: ScreenFrameProps) {
  const [location] = useLocation();
  return (
    <PageErrorBoundary location={location}>
      <Suspense fallback={<p role="status">Loading…</p>}>{children}</Suspense>
    </PageErrorBoundary>
  );
}
