import type { SignedInUser } from "@nanite/use-cases";
import { z } from "zod";

/**
 * The ID token claims the app reads. `sub` is the ID the API sees, so it is
 * required; a username that is missing, empty or not a string falls back to
 * `sub`.
 */
const profileSchema = z
  .looseObject({
    sub: z.string().min(1),
    // biome-ignore lint/style/useNamingConvention: an OIDC claim name.
    preferred_username: z.string().min(1).optional().catch(undefined),
  })
  .transform((profile): SignedInUser => ({
    id: profile.sub,
    name: profile.preferred_username ?? profile.sub,
  }));

/**
 * Reads the signed-in User from an OIDC profile (the ID token's claims).
 * Throws when the profile has no usable `sub`.
 */
export function toSignedInUser(profile: unknown): SignedInUser {
  const parsed = profileSchema.safeParse(profile);
  if (!parsed.success) {
    throw new Error(
      `The sign-in profile has no usable subject:\n${z.prettifyError(parsed.error)}`,
      { cause: parsed.error },
    );
  }
  return parsed.data;
}
