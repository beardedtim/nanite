import { UiProvider } from "@nanite/components";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";
import { Account } from "./Account";
import {
  type AccountActions,
  AccountActionsContext,
  AccountContext,
  type AccountContract,
} from "./AccountContext";

/**
 * A feature's contract is its whole world, so a fake contract is the right
 * seam here. Record what the feature asks its parent to do.
 */
function fakeAccount(overrides: Partial<AccountContract> = {}) {
  const calls: ("signIn" | "signOut")[] = [];
  const contract: AccountContract = {
    status: "signedOut",
    userName: undefined,
    error: undefined,
    ...overrides,
  };
  const actions: AccountActions = {
    signIn: () => {
      calls.push("signIn");
    },
    signOut: () => {
      calls.push("signOut");
    },
  };
  return { contract, actions, calls };
}

function renderAccount({
  contract,
  actions,
}: {
  readonly contract: AccountContract;
  readonly actions: AccountActions;
}) {
  return render(
    <UiProvider>
      <AccountContext value={contract}>
        <AccountActionsContext value={actions}>
          <Account />
        </AccountActionsContext>
      </AccountContext>
    </UiProvider>,
  );
}

describe("Account", () => {
  it.each(["checking", "completing"] as const)(
    "offers nothing while %s",
    async (status) => {
      const fake = fakeAccount({ status });
      const screen = await renderAccount(fake);

      await expect
        .element(screen.getByRole("group", { name: "Account" }))
        .not.toBeInTheDocument();
      await expect.element(screen.getByRole("button")).not.toBeInTheDocument();
      await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
    },
  );

  it("offers to sign in when the User is signed out", async () => {
    const { calls, ...fake } = fakeAccount({ status: "signedOut" });
    const screen = await renderAccount(fake);

    await screen.getByRole("button", { name: "Sign in" }).click();

    expect(calls).toStrictEqual(["signIn"]);
    await expect
      .element(screen.getByRole("button", { name: "Sign out" }))
      .not.toBeInTheDocument();
  });

  it("shows a disabled button while it leaves to sign in", async () => {
    const fake = fakeAccount({ status: "redirecting" });
    const screen = await renderAccount(fake);

    await expect
      .element(screen.getByRole("button", { name: "Signing in…" }))
      .toBeDisabled();
    await expect
      .element(screen.getByRole("button", { name: "Sign in", exact: true }))
      .not.toBeInTheDocument();
  });

  it("shows who is signed in, and signs them out", async () => {
    const { calls, ...fake } = fakeAccount({
      status: "signedIn",
      userName: "alice",
    });
    const screen = await renderAccount(fake);
    const account = screen.getByRole("group", { name: "Account" });

    await expect.element(account.getByText("alice")).toBeVisible();
    await account.getByRole("button", { name: "Sign out" }).click();

    expect(calls).toStrictEqual(["signOut"]);
    await expect
      .element(account.getByRole("button", { name: "Sign in" }))
      .not.toBeInTheDocument();
  });

  it("shows what went wrong, and lets the User try again", async () => {
    const { calls, ...fake } = fakeAccount({
      status: "failed",
      error: "Signing in didn't work. Try again.",
    });
    const screen = await renderAccount(fake);

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent("Signing in didn't work. Try again.");
    await screen.getByRole("button", { name: "Sign in" }).click();

    expect(calls).toStrictEqual(["signIn"]);
  });

  it.each([undefined, ""])(
    "still says what went wrong when the error is %j",
    async (error) => {
      const fake = fakeAccount({ status: "failed", error });
      const screen = await renderAccount(fake);

      await expect
        .element(screen.getByRole("alert"))
        .toHaveTextContent("Signing in didn't work. Try again.");
    },
  );

  it.each([undefined, ""])(
    "still says the User is signed in when the name is %j",
    async (userName) => {
      const fake = fakeAccount({ status: "signedIn", userName });
      const screen = await renderAccount(fake);
      const account = screen.getByRole("group", { name: "Account" });

      await expect.element(account.getByText("Signed in")).toBeVisible();
      await expect
        .element(account.getByRole("button", { name: "Sign out" }))
        .toBeVisible();
    },
  );

  it("fails loudly without a provider", async () => {
    await expect(
      render(
        <UiProvider>
          <Account />
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useAccount must be used inside a <AccountContext> provider",
    );
  });

  it("fails loudly without an actions provider", async () => {
    const { contract } = fakeAccount();
    await expect(
      render(
        <UiProvider>
          <AccountContext value={contract}>
            <Account />
          </AccountContext>
        </UiProvider>,
      ),
    ).rejects.toThrow(
      "useAccountActions must be used inside a <AccountActionsContext> provider",
    );
  });
});
