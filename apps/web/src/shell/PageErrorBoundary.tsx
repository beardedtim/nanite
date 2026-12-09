import { Alert, Button } from "@chakra-ui/react";
import { Component, type ReactNode } from "react";

interface PageErrorBoundaryProps {
  /** The current path. Other paths render again after a page fails. */
  location: string;
  children: ReactNode;
}

interface PageErrorBoundaryState {
  failed: boolean;
  /** The path that failed, once React has reported the error. */
  failedAt: string | undefined;
}

function reload(): void {
  globalThis.location.reload();
}

/**
 * Catches a page that fails to render or to load its code (a lazy screen
 * whose chunk cannot be fetched), so the navigation and other pages stay
 * usable. A class, because React offers error boundaries only as class
 * components. The failed path keeps showing the error until a reload: a lazy
 * screen keeps its failed import, so rendering it again would not help.
 */
export class PageErrorBoundary extends Component<
  PageErrorBoundaryProps,
  PageErrorBoundaryState
> {
  static getDerivedStateFromError(): Partial<PageErrorBoundaryState> {
    return { failed: true };
  }

  override state: PageErrorBoundaryState = {
    failed: false,
    failedAt: undefined,
  };

  override componentDidCatch(): void {
    this.setState({ failedAt: this.props.location });
  }

  override render() {
    const { failed, failedAt } = this.state;
    const { location, children } = this.props;
    if (!failed || (failedAt !== undefined && failedAt !== location)) {
      return children;
    }
    return (
      <Alert.Root role="alert" status="error">
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>This page could not be shown.</Alert.Title>
          <Alert.Description>
            Check your connection, then reload to try again.
          </Alert.Description>
        </Alert.Content>
        <Button onClick={reload} size="sm">
          Reload
        </Button>
      </Alert.Root>
    );
  }
}
