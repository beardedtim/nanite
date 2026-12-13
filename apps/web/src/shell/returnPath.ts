import { authCallbackPath } from "../paths";

/**
 * Where to come back to after signing in: this page, with its query. From
 * the callback page (after a failed sign-in) it is Home instead, since that
 * URL holds a one-time code that has already been used. The header's Sign in
 * and the sign-in prompt's both use it.
 */
export function returnPath(location: string, search: string): string {
  if (location === authCallbackPath) {
    return "/";
  }
  return search === "" ? location : `${location}?${search}`;
}
