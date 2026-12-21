import { useEffect, type RefObject } from "react";

/**
 * Keyboard and focus handling, which is where an accessible dialog usually
 * breaks: focus must go in, stay in, and come back to where it started.
 */
const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function focusableWithin(container: HTMLElement): HTMLElement[] {
  // Visibility is decided by the attributes that mean "not reachable", not by
  // layout: `offsetParent` is null in any environment without layout (a test,
  // a hidden tab), and a trap that treats every element as invisible would
  // move focus to itself and leave the reader stuck.
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) =>
      !element.hasAttribute("disabled") &&
      !element.hasAttribute("hidden") &&
      element.getAttribute("aria-hidden") !== "true",
  );
}

/**
 * Wraps Tab at the edges of the container. Pure, so it can be tested without a
 * renderer and reused by any dialog.
 */
export function trapTabKey(event: { key: string; shiftKey: boolean; preventDefault(): void }, container: HTMLElement): void {
  if (event.key !== "Tab") return;
  const items = focusableWithin(container);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!event.shiftKey && active === last) {
    event.preventDefault();
    first?.focus();
    return;
  }
  if (event.shiftKey && (active === first || active === container)) {
    event.preventDefault();
    last?.focus();
  }
}

export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useEffect(() => {
    const container = ref.current;
    if (!active || !container) return;
    const previous = document.activeElement as HTMLElement | null;
    const items = focusableWithin(container);
    (items[0] ?? container).focus();
    const onKeyDown = (event: KeyboardEvent) => trapTabKey(event, container);
    container.addEventListener("keydown", onKeyDown);
    return () => {
      container.removeEventListener("keydown", onKeyDown);
      previous?.focus?.();
    };
  }, [ref, active]);
}

/** Enter and Space should do what a click does, on anything that acts like one. */
export function activateOnKey(run: () => void) {
  return (event: { key: string; preventDefault(): void }) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    run();
  };
}
