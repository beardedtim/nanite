// Prints a well-formed RS256 access token for the default issuer and audience,
// signed with a throwaway key. The API cannot check it without its issuer's
// key set, which is the point: it shows what /v0 does when that key set
// cannot be fetched. Run from services/api, so `jose` resolves:
//   cd services/api && node --input-type=module < <path>/make-token.mjs
import { generateKeyPair, SignJWT } from "jose";

const { privateKey } = await generateKeyPair("RS256");
const token = await new SignJWT({ sub: "manual-test-user" })
  .setProtectedHeader({ alg: "RS256", kid: "manual-test-key", typ: "JWT" })
  .setIssuer("http://127.0.0.1:5209/realms/nanite")
  .setAudience("nanite-api")
  .setIssuedAt()
  .setExpirationTime("1h")
  .sign(privateKey);
process.stdout.write(`${token}\n`);
