import { Button, Flex } from "@chakra-ui/react";
import { type KeyboardEvent, type Ref, useCallback } from "react";
import { focusTab, type Tab, tabs } from "./tabs";

/** Each tab's ID, or the ID of the panel it controls. */
type TabIds = Readonly<Record<Tab, string>>;

const tabLabels: Readonly<Record<Tab, string>> = {
  chat: "Chat",
  search: "Search",
};

/** The tab a key moves to from `tab`, or `undefined` for a key that does not move. */
function tabForKey(key: string, tab: Tab): Tab | undefined {
  switch (key) {
    case "ArrowLeft":
    case "ArrowRight":
      return tab === "chat" ? "search" : "chat";
    case "Home":
      return "chat";
    case "End":
      return "search";
    default:
      return undefined;
  }
}

interface TabButtonProps {
  readonly tab: Tab;
  readonly selected: boolean;
  readonly choose: (tab: Tab) => void;
  readonly id: string;
  readonly controls: string;
}

function TabButton({ tab, selected, choose, id, controls }: TabButtonProps) {
  const onClick = useCallback(() => choose(tab), [choose, tab]);
  return (
    <Button
      aria-controls={controls}
      aria-selected={selected}
      id={id}
      onClick={onClick}
      role="tab"
      size="sm"
      tabIndex={selected ? 0 : -1}
      variant={selected ? "solid" : "ghost"}
    >
      {tabLabels[tab]}
    </Button>
  );
}

interface WorkspaceTabsProps {
  /** The selected tab. */
  readonly tab: Tab;
  readonly choose: (tab: Tab) => void;
  /** Each tab's own ID. */
  readonly tabIds: TabIds;
  /** The ID of the panel each tab shows. */
  readonly panelIds: TabIds;
  /** The tab list itself, for `focusTab`. */
  readonly ref?: Ref<HTMLDivElement>;
}

/**
 * Chat and Search, as tabs: the selected one is the only one in the tab
 * order, and the arrow keys, Home and End move between them.
 */
export function WorkspaceTabs({
  tab,
  choose,
  tabIds,
  panelIds,
  ref,
}: WorkspaceTabsProps) {
  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const target = tabForKey(event.key, tab);
      if (target === undefined) {
        return;
      }
      event.preventDefault();
      choose(target);
      focusTab(event.currentTarget, target);
    },
    [tab, choose],
  );
  return (
    <Flex
      aria-label="Chat and Workspace"
      gap="2"
      marginBottom="4"
      onKeyDown={onKeyDown}
      ref={ref}
      role="tablist"
    >
      {tabs.map((each) => (
        <TabButton
          choose={choose}
          controls={panelIds[each]}
          id={tabIds[each]}
          key={each}
          selected={tab === each}
          tab={each}
        />
      ))}
    </Flex>
  );
}
