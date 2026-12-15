import { Link } from "@chakra-ui/react";
import { type MouseEvent, type ReactNode, useCallback } from "react";
import { linkUnderline } from "./linkUnderline";

/** The mouse button that opens a link in a new tab. */
const middleButton = 1;

/** What a link in the text does instead of leaving the app. */
export interface MarkdownLinkAction {
  /**
   * Says where the link goes, as the link's description (and tooltip),
   * such as "Open Confessions › Book I › Chapter 1". The link's own text
   * stays as its name.
   */
  readonly label: string;
  /** Runs when the User follows the link. The app stays in this tab. */
  readonly activate: () => void;
}

/**
 * Answers for the links the caller handles itself: an action for `href`, or
 * `undefined` to leave the link as it is.
 */
export type MarkdownLinks = (href: string) => MarkdownLinkAction | undefined;

/**
 * A link `links` answered for: a real link in the text, so it wraps as text
 * does, described by the answer's `label`. Following it in any way (a click,
 * Enter, a click with Ctrl, Cmd, Shift or Alt, a middle click) runs
 * `activate` instead, so it never leaves the page or opens a tab. A right
 * click still opens the browser's menu.
 */
export function AnswerLink({
  href,
  action,
  children,
}: {
  readonly href: string;
  readonly action: MarkdownLinkAction;
  readonly children: ReactNode;
}) {
  const follow = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      action.activate();
    },
    [action],
  );
  const followMiddle = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (event.button === middleButton) {
        follow(event);
      }
    },
    [follow],
  );
  return (
    <Link
      {...linkUnderline}
      // Inline, not the Link recipe's inline-flex box, so a long one breaks
      // across lines with the sentence around it.
      display="inline"
      href={href}
      onAuxClick={followMiddle}
      onClick={follow}
      title={action.label}
    >
      {children}
    </Link>
  );
}
