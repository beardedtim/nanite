import { Box, Button, Flex } from "@chakra-ui/react";
import { type KeyboardEvent, type Ref, useCallback } from "react";
import { focusTab, type Tab, tabs } from "./tabs";

/** Each tab's ID, or the ID of the panel it controls. */
type TabIds = Readonly<Record<Tab, string>>;

/** The tab a key moves to from `tab`, or `undefined` for a key that does not move. */
function tabForKey(key: string, tab: Tab): Tab | undefined {
  switch (key) {
    case "ArrowLeft":
    case "ArrowRight":
      return tab === "chat" ? "workspace" : "chat";
    case "Home":
      return "chat";
    case "End":
      return "workspace";
    default:
      return undefined;
  }
}

interface TabButtonProps {
  readonly tab: Tab;
  readonly label: string;
  readonly selected: boolean;
  readonly choose: (tab: Tab) => void;
  readonly id: string;
  readonly controls: string;
}

function TabButton({
  tab,
  label,
  selected,
  choose,
  id,
  controls,
}: TabButtonProps) {
  const onClick = useCallback(() => choose(tab), [choose, tab]);
  return (
    <Button
      aria-controls={controls}
      aria-selected={selected}
      // The Workspace's tab may say a long place (a cited Passage's): it
      // shrinks to an ellipsis rather than pushing off a narrow screen, and
      // the full place stays its name and its tooltip. Chat never shrinks.
      flexShrink={tab === "chat" ? "0" : "1"}
      id={id}
      onClick={onClick}
      role="tab"
      size="sm"
      tabIndex={selected ? 0 : -1}
      title={label}
      variant={selected ? "solid" : "ghost"}
    >
      <Box as="span" truncate>
        {label}
      </Box>
    </Button>
  );
}

interface WorkspaceTabsProps {
  /** The selected tab. */
  readonly tab: Tab;
  readonly choose: (tab: Tab) => void;
  /** What the Workspace's tab says: what the Workspace shows. */
  readonly workspaceLabel: string;
  /** Each tab's own ID. */
  readonly tabIds: TabIds;
  /** The ID of the panel each tab shows. */
  readonly panelIds: TabIds;
  /** The tab list itself, for `focusTab`. */
  readonly ref?: Ref<HTMLDivElement>;
}

/**
 * Chat and the Workspace, as tabs: the selected one is the only one in the
 * tab order, and the arrow keys, Home and End move between them.
 */
export function WorkspaceTabs({
  tab,
  choose,
  workspaceLabel,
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
      minWidth="0"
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
          label={each === "chat" ? "Chat" : workspaceLabel}
          selected={tab === each}
          tab={each}
        />
      ))}
    </Flex>
  );
}
