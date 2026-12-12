import type { IdentityEvent } from "./events";
import type { SignedInUser } from "./user";

const signedOutState: SessionState = {
  status: "signedOut",
  user: undefined,
  error: undefined,
};

function signedIn(user: SignedInUser): SessionState {
  return { status: "signedIn", user, error: undefined };
}

export type SessionStatus =
  | "checking"
  | "signedOut"
  | "redirecting"
  | "completing"
  | "signedIn"
  | "failed";

export interface SessionState {
  readonly status: SessionStatus;
  /** Set only while `signedIn`. */
  readonly user: SignedInUser | undefined;
  /** A message for the User; set only while `failed`. */
  readonly error: string | undefined;
}

/** Before the stored session has been read. */
export const initialSessionState: SessionState = {
  status: "checking",
  user: undefined,
  error: undefined,
};

/**
 * Gives each identity event its meaning. Pure.
 *
 * - `noSessionFound` only ends `checking`; from any other status it is
 *   ignored. A restore that settles during or after the sign-in callback
 *   must not undo it: not `completing`, and not the error of a failed
 *   callback.
 * - `signInAbandoned` returns to `signedOut` only from `redirecting`; from
 *   any other status it is ignored, so a page that comes back late cannot
 *   undo a sign-in or a failure reported since.
 * - `signOutIncomplete` leaves the User signed out with no error: the stored
 *   session is gone, so the app shows "Sign in", and only the provider's own
 *   session may live on.
 */
export function sessionReducer(
  state: SessionState,
  event: IdentityEvent,
): SessionState {
  switch (event.type) {
    case "sessionRestored":
      return signedIn(event.user);
    case "noSessionFound":
      return state.status === "checking" ? signedOutState : state;
    case "signInStarted":
      return { status: "redirecting", user: undefined, error: undefined };
    case "signInAbandoned":
      return state.status === "redirecting" ? signedOutState : state;
    case "signInCompleting":
      return { status: "completing", user: undefined, error: undefined };
    case "signedIn":
      return signedIn(event.user);
    case "signedOut":
    case "signOutIncomplete":
      return signedOutState;
    case "sessionFailed":
      return { status: "failed", user: undefined, error: event.message };
    default:
      // The compiler proves every event is handled; at runtime an unknown
      // event leaves state alone.
      event satisfies never;
      return state;
  }
}
