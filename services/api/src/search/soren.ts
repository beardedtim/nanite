const trailingSlashes = /\/+$/u;

/**
 * Reaches Soren, the theology service that holds the corpus and its search:
 * sends it `request` and resolves with its response. Only the request's path
 * and query count; this decides where it goes.
 */
export type Soren = (request: Request) => Promise<Response>;

/**
 * Sends each request to Soren at `baseUrl`, with the request's path appended
 * to the base URL's own path, so `https://example.org/soren` (with or without
 * a final `/`) sends `/api/search?q=x` to
 * `https://example.org/soren/api/search?q=x`. `send` is `fetch` unless a test
 * gives its own.
 */
export function sorenAt(
  baseUrl: string,
  send: (request: Request) => Promise<Response> = fetch,
): Soren {
  const base = new URL(baseUrl);
  const prefix = base.pathname.replace(trailingSlashes, "");
  return (request) => {
    const { pathname, search } = new URL(request.url);
    const target = new URL(base);
    target.pathname = `${prefix}${pathname}`;
    target.search = search;
    return send(new Request(target, request));
  };
}
