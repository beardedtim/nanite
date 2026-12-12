import { err, ok, type Result } from "@nanite/lib";
import type { Manifest, ManifestApi, ManifestError } from "@nanite/use-cases";
import { z } from "zod";
import type { AccessTokenSource } from "../shared/accessToken";
import { everySectionId } from "../shared/sectionIds";
import { apiRoot, describeCause, errorText } from "./responses";

const unauthorized = 401;
const path = "/v0/manifest";

const knownSectionIdSchema = z.enum(everySectionId);

/**
 * The Manifest as the API sends it. Sections are objects so they can gain
 * fields; one this app does not know is dropped, so a new Section on the API
 * does not break an older app. Fields the schema does not name are ignored.
 */
const manifestSchema = z
  .object({
    user: z.object({ id: z.string().min(1), name: z.string().min(1) }),
    sections: z.array(z.object({ id: z.string() })),
  })
  .transform(({ user, sections }): Manifest => ({
    user: { id: user.id, name: user.name },
    // A Set keeps each ID in its first place.
    sections: [
      ...new Set(
        sections.flatMap(({ id }) => {
          const known = knownSectionIdSchema.safeParse(id);
          return known.success ? [known.data] : [];
        }),
      ),
    ],
  }));

type Outcome<T> = Result<T, ManifestError>;

// What the API sent, checked: adapters own the schemas for what they read.
async function read(response: Response): Promise<Outcome<Manifest>> {
  const cannotRead = `GET ${path} sent what this app cannot read as a Manifest`;
  let text: string;
  try {
    text = await response.text();
  } catch (cause) {
    return err({
      kind: "unavailable",
      detail: `GET ${path} could not be read: ${describeCause(cause)}`,
    });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return err({
      kind: "unreadable",
      detail: `${cannotRead}: the body is not JSON.`,
    });
  }
  const parsed = manifestSchema.safeParse(body);
  if (!parsed.success) {
    return err({
      kind: "unreadable",
      detail: `${cannotRead}:\n${z.prettifyError(parsed.error)}`,
    });
  }
  return ok(parsed.data);
}

export interface HttpManifestOptions {
  /** Where the API is served, e.g. "/api" or "http://localhost:8787". */
  readonly baseUrl: string;
  /** The signed-in User's access token, sent as a Bearer token. */
  readonly accessToken: AccessTokenSource;
  /** Defaults to the global `fetch`; tests route it into the API in-process. */
  readonly fetch?: typeof fetch;
}

/**
 * The signed-in User's Manifest from the API service (`services/api`), at
 * `GET /v0/manifest` with the access token as a Bearer token.
 *
 * - With no token, `load` answers `unauthorized` and sends nothing; a 401 is
 *   `unauthorized` too.
 * - Any other non-2xx is `unavailable`, with the status and the API's `error`
 *   text, and so is a request `fetch` cannot send.
 * - A body that is not JSON, or fails the schema, is `unreadable`. Section
 *   IDs this app does not know are dropped, and a repeated one keeps its
 *   first place.
 */
export function createHttpManifestApi({
  baseUrl,
  accessToken,
  fetch: send = fetch,
}: HttpManifestOptions): ManifestApi {
  const root = apiRoot(baseUrl);

  return {
    load: async () => {
      const token = await accessToken();
      if (token === undefined) {
        return err({
          kind: "unauthorized",
          detail: `GET ${path} was not sent: there is no access token.`,
        });
      }
      let response: Response;
      try {
        response = await send(`${root}${path}`, {
          method: "GET",
          headers: { authorization: `Bearer ${token}` },
        });
      } catch (cause) {
        return err({
          kind: "unavailable",
          detail: `GET ${path} could not be sent: ${describeCause(cause)}`,
        });
      }
      if (!response.ok) {
        return err({
          kind:
            response.status === unauthorized ? "unauthorized" : "unavailable",
          detail: `GET ${path} failed with ${response.status}: ${await errorText(response)}`,
        });
      }
      return await read(response);
    },
  };
}
