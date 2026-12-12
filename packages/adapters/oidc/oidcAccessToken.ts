import type { AccessTokenSource } from "../shared/accessToken";
import type { OidcManager } from "./oidcIdentity";

/**
 * The stored User's access token, read from the OIDC client each time it is
 * asked for, so a renewed token is sent as soon as it is stored. There is no
 * token (`undefined`) when no User is stored, when the stored User's token
 * has expired, and when the OIDC client cannot read its storage.
 */
export function createOidcAccessToken(manager: OidcManager): AccessTokenSource {
  return async () => {
    let user: Awaited<ReturnType<OidcManager["getUser"]>>;
    try {
      user = await manager.getUser();
    } catch {
      // Unreadable storage leaves nothing to send; the API's 401 would say no
      // more than that.
      return;
    }
    if (user === null || user.expired === true) {
      return;
    }
    return user.access_token;
  };
}
