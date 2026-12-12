// Access tokens for the tests of `/v0`, signed with a key pair made for the
// run, and the production checker that trusts that key pair.
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  type JWTVerifyGetKey,
  SignJWT,
} from "jose";
import { createJwtVerifier, type VerifyToken } from "../src/auth/verifyToken";

type KeyPair = Awaited<ReturnType<typeof generateKeyPair>>;

const algorithm = "RS256";
const keyId = "test-key";
const millisecondsPerSecond = 1000;
const anHourSeconds = 3600;

const trusted = await generateKeyPair(algorithm);

const trustedKeys = createLocalJWKSet({
  keys: [
    {
      ...(await exportJWK(trusted.publicKey)),
      kid: keyId,
      alg: algorithm,
      use: "sig",
    },
  ],
});

/** The issuer and audience the tests' checker expects. */
export const issuer = "http://keycloak.test/realms/nanite";
export const audience = "nanite-api";
/** The `sub` of a default token. */
export const userId = "8f6f3a52-1c2d-4e5f-9a0b-1c2d3e4f5a6b";

/**
 * A key pair the trusted key set does not hold. A token it signs still
 * carries the trusted key's ID, so only the signature tells them apart.
 */
export const untrusted = await generateKeyPair(algorithm);

/** A JWT time (seconds since the epoch), `offset` seconds from now. */
export function secondsFromNow(offset: number): number {
  return Math.floor(Date.now() / millisecondsPerSecond) + offset;
}

/** An hour, in the seconds JWT times count in. */
export const anHour = anHourSeconds;

/** The production checker, built on `keys` (by default, the trusted key set). */
export function verifier(keys: JWTVerifyGetKey = trustedKeys): VerifyToken {
  return createJwtVerifier({ issuer, audience, keys });
}

/** A checker that refuses every token, for tests that never reach `/v0`. */
export function refuseEveryToken(): Promise<undefined> {
  return Promise.resolve(undefined);
}

export interface SignOptions {
  /** Claims to add or replace, of any type, so a test can send a wrong one. */
  readonly claims?: Readonly<Record<string, unknown>>;
  /** Claims to leave out. */
  readonly without?: readonly string[];
  /** The key pair to sign with (by default, the trusted one). */
  readonly signer?: KeyPair;
}

/** A token that is valid unless `options` change it. */
export async function signToken(options: SignOptions = {}): Promise<string> {
  const claims: Record<string, unknown> = {
    iss: issuer,
    aud: audience,
    sub: userId,
    iat: secondsFromNow(0),
    exp: secondsFromNow(anHour),
    ...options.claims,
  };
  const without = new Set(options.without);
  const kept = Object.fromEntries(
    Object.entries(claims).filter(([name]) => !without.has(name)),
  );
  return await new SignJWT(kept)
    .setProtectedHeader({ alg: algorithm, kid: keyId, typ: "JWT" })
    .sign((options.signer ?? trusted).privateKey);
}
