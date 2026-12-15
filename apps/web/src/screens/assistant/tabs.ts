/** The tabs that switch between the Chat and the Workspace on a narrow screen. */
export type Tab = "chat" | "workspace";

/** The tabs, in the order they are shown. */
export const tabs: readonly Tab[] = ["chat", "workspace"];

/**
 * Moves focus to `tab` in `tablist`, which holds only the tabs, in the order
 * of `tabs`.
 */
export function focusTab(tablist: Element | null, tab: Tab): void {
  const button = tablist?.children.item(tabs.indexOf(tab));
  if (button instanceof HTMLElement) {
    button.focus();
  }
}
