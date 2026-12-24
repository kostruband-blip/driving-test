import { useState } from "react";
import { useLocation, useNavigate } from "react-router";

/**
 * For a page that starts a new set of questions. `clear` takes the place in the last set ("#q-12")
 * and the request that began the new one ("?preset=errors") out of the address. `clearing` is true
 * until the address has changed: the questions wait for it, or they would open at the old place.
 */
export function useFreshAddress(): { clearing: boolean; clear: () => void } {
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  const [clearing, setClearing] = useState(false);
  if (clearing && hash === "") setClearing(false);
  return {
    clearing,
    clear: () => {
      setClearing(hash !== "");
      void navigate({ pathname, search: "", hash: "" }, { replace: true, preventScrollReset: true });
    },
  };
}
