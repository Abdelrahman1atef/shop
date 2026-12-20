import { useEffect, useState } from "react";

/** Mirrors the prototype's short skeleton window on first paint. */
export function useLoading(delay = 200) {
  const [loading, set] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => set(false), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  return loading;
}
