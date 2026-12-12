import { type JWTVerifyGetKey, errors, jwtVerify } from "jose";

// The errors that say "this token is not valid". Every one of them is decided
// by the token itself, so a client can always cause them. Every other error,
// `jose`'s own included, says the API cannot check tokens at all (the key set
// timed out, answered other than 200, or is malformed), and must reach
// `onError` as a 500 rather than turn every request away with a 401.
const tokenErrors = [
  // Not a compact JWS, or a header or segment that does not decode.
  errors.JWSInvalid,
  // A payload that is not a JWT claims set.
  errors.JWTInvalid,
  // An `alg` other than RS256 (`none` included).
  errors.JOSEAlgNotAllowed,
  // A `crit` header parameter this API does not understand. With RS256 the
  // only key `jose` imports is an RSA one, so the key set cannot cause it.
  errors.JOSENotSupported,
  // Signed by a key the issuer does not publish.
  errors.JWSSignatureVerificationFailed,
  // A `kid` the key set does not hold, even after a remote key set was
  // fetched again (at most every 30 seconds).
  errors.JWKSNoMatchingKey,
  // No `kid`, and several keys that could have signed it.
  errors.JWKSMultipleMatchingKeys,
  // Past its `exp`.
  errors.JWTExpired,
  // A wrong `iss` or `aud`, no `exp`, a `nbf` in the future, a malformed
  // claim.
  errors.JWTClaimValidationFailed,
];

function isTokenError(cause: unknown): boolean {
  return tokenErrors.some((tokenError) => cause instanceof tokenError);
}

export interface User {
  /** The token's `sub`: who the identity provider says signed in. */
  readonly id: string;
  /**
   * The token's `preferred_username` when it is non-empty text, else its
   * `sub`. The web app names a User the same way.
   */
  readonly name: string;
}

/** The user the token belongs to, or `undefined` when the token is not valid. */
export type VerifyToken = (token: string) => Promise<User | undefined>;

export interface JwtVerifierOptions {
  /** The `iss` every token must carry. */
  readonly issuer: string;
  /** An `aud` every token must carry. */
  readonly audience: string;
  /** The key set the tokens are signed with. */
  readonly keys: JWTVerifyGetKey;
}

/**
 * Checks RS256 access tokens from one issuer, for one audience, against the
 * issuer's key set.
 */
export function createJwtVerifier(options: JwtVerifierOptions): VerifyToken {
  const { issuer, audience, keys } = options;
  return async (token) => {
    try {
      const { payload } = await jwtVerify(token, keys, {
        issuer,
        audience,
        algorithms: ["RS256"],
        // `jose` checks `exp` only when it is there; one that never expires
        // is not valid either.
        requiredClaims: ["exp"],
      });
      // `jose` does not check the type of `sub`.
      if (typeof payload.sub !== "string" || payload.sub === "") {
        return;
      }
      const username = payload.preferred_username;
      return {
        id: payload.sub,
        name:
          typeof username === "string" && username !== ""
            ? username
            : payload.sub,
      };
    } catch (cause) {
      if (isTokenError(cause)) {
        return;
      }
      throw cause;
    }
  };
}
