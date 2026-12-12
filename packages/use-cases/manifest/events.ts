import type { Manifest } from "./manifest";

/**
 * Everything the Manifest use-cases report. `manifestLoading` marks the start
 * of a load, so the reducer alone can drive `status`. Every failure is
 * reported as `manifestFailed`; the use-cases never throw.
 */
export type ManifestEvent =
  | { readonly type: "manifestLoading" }
  | { readonly type: "manifestLoaded"; readonly manifest: Manifest }
  | { readonly type: "manifestFailed"; readonly message: string };
