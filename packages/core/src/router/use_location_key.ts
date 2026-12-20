import { useEffect, useState } from "react";

/**
 * The current location as a string, for a boundary that has to clear a caught
 * error when the app moves on and cannot read the router itself.
 *
 * Hash navigation and back/forward fire these events; an in-app pushState does
 * not, which is why route errors are also handled inside the router by each
 * app's errorElement.
 */
export function useLocationKey() {
  const [key, setKey] = useState(() =>
    typeof window === "undefined" ? "" : window.location.hash || "/",
  );
  useEffect(() => {
    const update = () => setKey(window.location.hash || "/");
    window.addEventListener("hashchange", update);
    window.addEventListener("popstate", update);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener("popstate", update);
    };
  }, []);
  return key;
}
