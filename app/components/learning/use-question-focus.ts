import { type RefObject, useEffect, useRef } from "react";

/**
 * Moves the reader to a new question: its start comes into sight if it is hidden above, and its
 * heading gets the focus. Only after `follow.current` was set, never when a page has just opened.
 */
export function useQuestionFocus(heading: RefObject<HTMLHeadingElement | null>, position: number): RefObject<boolean> {
  const follow = useRef(false);
  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    const screen = heading.current?.closest("[data-play]");
    if (screen && screen.getBoundingClientRect().top < parseFloat(getComputedStyle(screen).scrollMarginTop)) screen.scrollIntoView();
    heading.current?.focus({ preventScroll: true });
  }, [heading, position]);
  return follow;
}
