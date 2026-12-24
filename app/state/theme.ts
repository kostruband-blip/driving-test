import { useEffect } from "react";

import type { Theme } from "@/domain/user/preferences";
import { KEYS } from "@/data/user-repositories";
import { useAppState } from "./app-state";

const DARK = "(prefers-color-scheme: dark)";

/** Runs in <head> before the first paint, so that a dark page never flashes white. */
export const THEME_SCRIPT = `(function(){var t;try{t=JSON.parse(localStorage.getItem(${JSON.stringify(KEYS.preferences)})).data.theme}catch(e){}`
  + `if(t==="dark"||t!=="light"&&matchMedia("${DARK}").matches)document.documentElement.dataset.theme="dark"})()`;

function applyTheme(theme: Theme) {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia(DARK).matches);
  if (dark) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  const bar = getComputedStyle(document.documentElement).getPropertyValue("--c-browser-bar").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bar);
}

/** Follows the choice of the learner or, without one, the device. */
export function useTheme() {
  const { preferences } = useAppState();
  const theme = preferences === null ? null : preferences.theme ?? "system";
  useEffect(() => {
    if (theme === null) return;
    applyTheme(theme);
    const device = window.matchMedia(DARK);
    const follow = () => applyTheme(theme);
    device.addEventListener("change", follow);
    return () => device.removeEventListener("change", follow);
  }, [theme]);
}
