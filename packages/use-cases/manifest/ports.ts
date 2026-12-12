import type { Result } from "@nanite/lib";
import type { Manifest } from "./manifest";

/**
 * Why the Manifest could not be loaded. Plain data, told apart by `kind`:
 *
 * - `unauthorized`: there is no access token to send, or the API answered 401.
 * - `unavailable`: the request could not be sent, or the API answered another non-2xx.
 * - `unreadable`: the body is not JSON or fails the schema.
 *
 * `detail` is for logs, never for the User.
 */
export type ManifestError =
  | { readonly kind: "unauthorized"; readonly detail: string }
  | { readonly kind: "unavailable"; readonly detail: string }
  | { readonly kind: "unreadable"; readonly detail: string };

/**
 * Where the signed-in User's Manifest comes from. `load` reports an expected
 * failure as an `err`; its promise rejects only for a bug.
 */
export interface ManifestApi {
  readonly load: () => Promise<Result<Manifest, ManifestError>>;
}

/** The ports every Manifest use-case takes. */
export interface ManifestPorts {
  readonly manifest: ManifestApi;
}
