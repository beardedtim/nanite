import { createContext, use } from "react";

/**
 * Where the User's session stands. `checking` and `completing` are the app
 * finding out, so there is nothing to offer yet.
 */
export type AccountStatus =
  | "checking"
  | "signedOut"
  | "redirecting"
  | "completing"
  | "signedIn"
  | "failed";

/** What the Account feature needs from its parent. */
export interface AccountContract {
  readonly status: AccountStatus;
  /**
   * The signed-in User's name. Always set, and not empty, while `status` is
   * `signedIn`; ignored otherwise.
   */
  readonly userName: string | undefined;
  /**
   * What went wrong, as a fixed message for the User. Always set, and not
   * empty, while `status` is `failed`; ignored otherwise.
   */
  readonly error: string | undefined;
}

/** What the Account feature asks its parent to do. */
export interface AccountActions {
  readonly signIn: () => void;
  readonly signOut: () => void;
}

export const AccountContext = createContext<AccountContract | null>(null);
export const AccountActionsContext = createContext<AccountActions | null>(null);

export function useAccount(): AccountContract {
  const value = use(AccountContext);
  if (value === null) {
    throw new Error(
      "useAccount must be used inside a <AccountContext> provider",
    );
  }
  return value;
}

export function useAccountActions(): AccountActions {
  const value = use(AccountActionsContext);
  if (value === null) {
    throw new Error(
      "useAccountActions must be used inside a <AccountActionsContext> provider",
    );
  }
  return value;
}
