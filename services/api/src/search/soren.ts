const trailingSlashes = /\/+$/u;

const unprocessable = 422;

// The origin is a placeholder: `Soren` decides where the request goes.
const sorenOrigin = "http://soren";

/** A promise that rejects with the signal's reason once it aborts. */
function abortedBy(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener(
      "abort",
      () => {
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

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

/** What Soren answered: its status, and its JSON body when the status is 2xx or 422. */
export interface SorenAnswer {
  readonly status: number;
  /** `undefined` for any other status, and for a 422 whose body is not JSON. */
  readonly body: unknown;
}

/** What to ask Soren: a path, and a JSON body for a `POST`. */
export interface SorenAsk {
  readonly path: string;
  readonly body?: unknown;
}

/**
 * Soren's answer to `ask` (a `GET`, or a `POST` of JSON when it has a body),
 * or a rejection when Soren cannot be reached, its 2xx body is not JSON, or
 * `signal` aborts first. Aborting `signal` cancels the request.
 */
export async function askSoren(
  soren: Soren,
  ask: SorenAsk,
  signal: AbortSignal,
): Promise<SorenAnswer> {
  const request =
    ask.body === undefined
      ? new Request(`${sorenOrigin}${ask.path}`, { signal })
      : new Request(`${sorenOrigin}${ask.path}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(ask.body),
          signal,
        });
  const answered = (async () => {
    const response = await soren(request);
    if (response.ok) {
      return { status: response.status, body: await response.json() };
    }
    if (response.status === unprocessable) {
      const body: unknown = await response.json().catch(() => undefined);
      return { status: response.status, body };
    }
    await response.body?.cancel();
    return { status: response.status, body: undefined };
  })();
  // A Soren that ignores the signal still loses the race.
  return await Promise.race([answered, abortedBy(signal)]);
}
