import { useEffect, useState } from "react";

/**
 * Announces a message that already exists when the region mounts.
 *
 * A live region created with its text already inside it is not read out, which
 * is the case for every loading and empty state: the region and its copy appear
 * in the same render. So the region mounts empty and receives the text one tick
 * later, which is the change assistive tech announces.
 *
 * An error does not use this: role="alert" announces on insertion, which is the
 * interruption an error should have.
 */
export function Announcement({ text }: { text: string }) {
  const [announced, setAnnounced] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnounced(text), 0);
    return () => window.clearTimeout(timer);
  }, [text]);
  return (
    <span className="sr-only" role="status" aria-atomic="true">
      {announced}
    </span>
  );
}
