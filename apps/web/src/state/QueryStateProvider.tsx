import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

interface QueryStateProviderProps {
  readonly children: ReactNode;
}

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // A failed load reaches TanStack only as a failure the User sees and
        // retries with Try again; it never retries by itself.
        retry: false,
        // The Manifest loads once per sign-in: it never goes stale, and
        // neither focusing the window nor reconnecting loads it again.
        staleTime: Number.POSITIVE_INFINITY,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        // Always run the load, even offline, so the User sees "Check your
        // connection" and Try again, not a "Loading…" that waits for the
        // network to come back.
        networkMode: "always",
      },
    },
  });
}

/**
 * The app's cache for data loaded through API ports (today, the Manifest).
 * Each mounted provider makes its own client, so every render of the app,
 * and every test, starts with an empty cache. The client's defaults live
 * only here; tests wrap their tree in this provider and never pass a client.
 */
export function QueryStateProvider({ children }: QueryStateProviderProps) {
  const [client] = useState(createQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
