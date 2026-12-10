import { type RefObject, useCallback, useEffect, useRef } from "react";

/** How close to the bottom still counts as "at the bottom", in pixels. */
const nearBottomPx = 32;

export interface StickToBottom {
  /** The element that scrolls. */
  readonly scroller: RefObject<HTMLDivElement | null>;
  /** Everything inside it, whose growth is followed. */
  readonly content: RefObject<HTMLDivElement | null>;
  readonly onScroll: () => void;
  /** Scrolls to the bottom and follows new content again from there. */
  readonly stick: () => void;
}

/**
 * Keeps a scrolling area at its bottom as its content grows, unless the User
 * has scrolled up; scrolling back down follows the content again.
 */
export function useStickToBottom(): StickToBottom {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const atBottom = useRef<boolean>(true);
  // Where the area was last scrolled to, by the User or by this hook.
  const lastTop = useRef(0);

  const toBottom = useCallback((element: HTMLDivElement) => {
    element.scrollTop = element.scrollHeight;
    lastTop.current = element.scrollTop;
  }, []);

  // Any move up by the User stops the following, however small: a trackpad
  // or an arrow key scrolls a few pixels at a time. Only a move down (or this
  // hook's own scroll) that ends near the bottom resumes it. "Not at the
  // bottom" alone means nothing: a scroll event can land after the content
  // has grown again, before this hook has caught up.
  const onScroll = useCallback(() => {
    const element = scroller.current;
    if (element === null) {
      return;
    }
    const top = element.scrollTop;
    const distance = element.scrollHeight - top - element.clientHeight;
    // A fallback: content shrinking lowers `scrollTop` but leaves the area at
    // the bottom. (In Chromium the observer has already caught up by then.)
    if (top < lastTop.current && distance > 1) {
      atBottom.current = false;
    } else if (distance <= nearBottomPx) {
      atBottom.current = true;
    }
    lastTop.current = top;
  }, []);

  const stick = useCallback(() => {
    atBottom.current = true;
    const element = scroller.current;
    if (element !== null) {
      toBottom(element);
    }
  }, [toBottom]);

  // A resize, not a render, is what moves the bottom: streamed text, a new
  // Message, or the Composer growing and shrinking the area.
  useEffect(() => {
    const element = scroller.current;
    const inner = content.current;
    if (element === null || inner === null) {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (atBottom.current) {
        toBottom(element);
      }
    });
    observer.observe(element);
    observer.observe(inner);
    return () => {
      observer.disconnect();
    };
  }, [toBottom]);

  return { scroller, content, onScroll, stick };
}
