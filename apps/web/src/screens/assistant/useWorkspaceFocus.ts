import { type FocusEvent, useCallback, useLayoutEffect, useRef } from "react";
import { focusTab, type Tab } from "./tabs";

interface WorkspaceFocusInput {
  /** Whether tabs switch between the Chat and the Workspace. */
  readonly tabbed: boolean;
  readonly tab: Tab;
  /** Whether the Workspace is shown. */
  readonly shown: boolean;
  readonly close: () => void;
}

/**
 * Keeps keyboard focus somewhere sensible when the Workspace takes the Chat's
 * place or goes away, since either hides the element that had focus:
 *
 * - When a Launch or a Citation selects the Workspace tab while focus was in
 *   the Chat, focus moves to the Workspace tab, the control that changed. (A
 *   Passage that opens then takes focus itself.)
 * - Closing the Workspace moves focus to the Message box.
 *
 * Spread `chatPanel` on the Chat's panel and pass `tablist` to the tabs.
 */
export function useWorkspaceFocus({
  tabbed,
  tab,
  shown,
  close,
}: WorkspaceFocusInput) {
  const chatPanel = useRef<HTMLDivElement>(null);
  const tablist = useRef<HTMLDivElement>(null);
  // Whether focus was last in the Chat. Hiding the Chat blurs it with no
  // new target, which does not count as leaving.
  const focusInChat = useRef(false);
  const focusMessageNext = useRef(false);

  const onFocus = useCallback(() => {
    focusInChat.current = true;
  }, []);
  const onBlur = useCallback((event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget !== null) {
      focusInChat.current = event.currentTarget.contains(event.relatedTarget);
    }
  }, []);

  useLayoutEffect(() => {
    if (!(tabbed && tab === "workspace" && focusInChat.current)) {
      return;
    }
    const active = document.activeElement;
    if (
      active === null ||
      active === document.body ||
      chatPanel.current?.contains(active) === true
    ) {
      focusInChat.current = false;
      focusTab(tablist.current, "workspace");
    }
  }, [tabbed, tab]);

  const closeWorkspace = useCallback(() => {
    focusMessageNext.current = true;
    close();
  }, [close]);
  useLayoutEffect(() => {
    if (!shown && focusMessageNext.current) {
      focusMessageNext.current = false;
      chatPanel.current?.querySelector("textarea")?.focus();
    }
  }, [shown]);

  return {
    tablist,
    chatPanel: { ref: chatPanel, onFocus, onBlur },
    closeWorkspace,
  };
}
