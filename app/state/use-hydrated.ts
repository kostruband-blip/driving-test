import { useSyncExternalStore } from "react";
import { useLocation } from "react-router";

const subscribe = () => () => undefined;

/**
 * False while the pre-rendered HTML is being hydrated, true afterwards. Anything
 * the build could not know (query, hash) must wait for it.
 */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

/** Whether the address points at the element with this id ("…#random"). */
export function useHashTarget(): (id: string) => boolean {
  const hydrated = useHydrated();
  const { hash } = useLocation();
  return (id) => hydrated && hash === `#${id}`;
}
