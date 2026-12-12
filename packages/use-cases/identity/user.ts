/** The User a sign-in session belongs to. */
export interface SignedInUser {
  /** The token's `sub`: the same ID the API sees. */
  readonly id: string;
  /** What the app shows: the preferred username, else the ID. */
  readonly name: string;
}
