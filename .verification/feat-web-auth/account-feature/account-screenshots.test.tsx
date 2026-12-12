// One-off evidence script, not part of the suite. Copy it into
// packages/features/account/ and run it from packages/features with
// `pnpm exec vitest run account/account-screenshots.test.tsx`; it writes one
// screenshot per status next to itself, under __screenshots__/.
import { Box, Flex, Text } from "@chakra-ui/react";
import { UiProvider } from "@nanite/components";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Account } from "./Account";
import { type AccountContract, AccountContext } from "./AccountContext";

const statuses: [string, Partial<AccountContract>][] = [
  ["01-checking", { status: "checking" }],
  ["02-signedOut", { status: "signedOut" }],
  ["03-redirecting", { status: "redirecting" }],
  ["04-completing", { status: "completing" }],
  ["05-signedIn", { status: "signedIn", userName: "alice" }],
  [
    "06-failed",
    { status: "failed", error: "Signing in didn't work. Try again." },
  ],
];

it.each(statuses)("screenshots %s", async (name, overrides) => {
  const contract: AccountContract = {
    status: "signedOut",
    userName: undefined,
    error: undefined,
    signIn: () => undefined,
    signOut: () => undefined,
    ...overrides,
  };
  // Vitest's default viewport is 414px wide; give the header room.
  await page.viewport(900, 300);
  // A stand-in header row like the one Shell will give it: a bordered bar
  // with links on the left and Account on the right.
  const screen = await render(
    <UiProvider>
      <Flex
        align="center"
        aria-label="Header"
        borderBottomWidth="1px"
        justify="space-between"
        px="4"
        py="3"
        role="banner"
        w="760px"
      >
        <Flex gap="4">
          <Text color="fg.muted">Home</Text>
          <Text color="fg.muted">Notes</Text>
          <Text color="fg.muted">Chat</Text>
        </Flex>
        <Box>
          <AccountContext value={contract}>
            <Account />
          </AccountContext>
        </Box>
      </Flex>
    </UiProvider>,
  );
  const header = screen.getByRole("banner");
  await expect.element(header).toBeVisible();
  await page.screenshot({
    path: `__screenshots__/${name}.png`,
    element: header,
  });
});
