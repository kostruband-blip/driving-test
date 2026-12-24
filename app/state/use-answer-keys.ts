import { useEffect, useRef } from "react";

import { useAppState } from "./app-state";

/** Elements that need the keys for themselves. */
const TYPING = "input, select, textarea, [contenteditable]";
/** An answer that is already chosen: Enter on it means "go on", not "choose it again". */
const CHOSEN = "[data-answer][aria-disabled], [data-answer][aria-pressed]";

/**
 * Keys 1–5 choose an answer, Enter goes on. A control under the focus keeps its own Enter, an open
 * dialog and text fields keep every key. The learner can switch the keys off in the settings.
 */
export function useAnswerKeys(actions: { onNumber?: ((number: number) => void) | undefined; onEnter?: (() => void) | undefined }): boolean {
  const { preferences } = useAppState();
  const enabled = preferences?.answerKeys !== false;
  const latest = useRef(actions);
  useEffect(() => { latest.current = actions; });
  useEffect(() => {
    if (!enabled) return;
    const press = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(TYPING) || document.querySelector("dialog[open]")) return;
      const { onNumber, onEnter } = latest.current;
      if (/^[1-9]$/.test(event.key)) {
        onNumber?.(Number(event.key));
      } else if (event.key === "Enter" && onEnter) {
        if (target?.closest("a, button, summary") && !target.closest(CHOSEN)) return;
        event.preventDefault();
        onEnter();
      }
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [enabled]);
  return enabled;
}
