/**
 * Where an HTTP adapter gets the access token it sends to the API. It
 * resolves `undefined` when there is no token to send, and never rejects for
 * an expected failure: a rejection is a bug.
 */
export type AccessTokenSource = () => Promise<string | undefined>;
