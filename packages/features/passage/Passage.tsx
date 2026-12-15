import { useStableActions } from "@nanite/components";
import {
  PassagePanel,
  type PassagePanelActions,
  PassagePanelActionsContext,
  PassagePanelContext,
  type PassagePanelContract,
} from "@nanite/widgets";
import { useMemo } from "react";
import { usePassage, usePassageActions } from "./PassageContext";

export interface PassageProps {
  /** The level of the Passage's title, under the heading Passage sits in. */
  readonly headingLevel: 2 | 3;
}

/**
 * One Passage on its own, with no Search around it, such as one the
 * Assistant cites: its title, details, text and where it comes from, as
 * Search shows a Passage opened from its results. Close passage is always
 * there, whether it opens, fails or is gone.
 */
export function Passage({ headingLevel }: PassageProps) {
  const { passage } = usePassage();
  const { retry, close } = usePassageActions();
  const panel = useMemo<PassagePanelContract>(
    // With no Search, there are no other Collections to tell it apart from.
    () => ({ passage, collectionLabel: null }),
    [passage],
  );
  const panelActions = useStableActions<PassagePanelActions>({ retry, close });
  return (
    <PassagePanelContext value={panel}>
      <PassagePanelActionsContext value={panelActions}>
        <PassagePanel headingLevel={headingLevel} />
      </PassagePanelActionsContext>
    </PassagePanelContext>
  );
}
