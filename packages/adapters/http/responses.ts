import { z } from "zod";

// Every error the API sends is `{ "error": string }`.
const errorBodySchema = z.object({ error: z.string() });

const trailingSlashes = /\/+$/u;

/** The API's `error` text, or the status text when the body is not one. */
export async function errorText(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = errorBodySchema.safeParse(body);
  return parsed.success ? parsed.data.error : response.statusText;
}

/** A thrown or rejected value, for a `detail`. */
export function describeCause(cause: unknown): string {
  return cause instanceof Error
    ? `${cause.name}: ${cause.message}`
    : String(cause);
}

/** A `baseUrl` with any trailing slashes dropped, ready to take a path. */
export function apiRoot(baseUrl: string): string {
  return baseUrl.replace(trailingSlashes, "");
}
