const controlCharacter = /\p{Cc}/u;

/** Where the app goes when a return path is not safe to follow. */
export const homePath = "/";

/**
 * Keeps `path` only if it stays inside the app: it starts with `/`, its second
 * character is neither `/` nor `\` (which browsers read as another host), and
 * it has no control characters. Anything else becomes `/`. The query string
 * is kept.
 */
export function safeReturnTo(path: string): string {
  const staysInApp =
    path.startsWith("/") &&
    path[1] !== "/" &&
    path[1] !== "\\" &&
    !controlCharacter.test(path);
  return staysInApp ? path : homePath;
}
