/**
 * Prefetch on intent: fetch a route or a record when the pointer or the focus
 * lands on the link, not when the page loads. Everything on the page would be
 * a wasted download on a phone; the thing the reader is about to open is not.
 */
export type IntentOptions = {
  /** Wait this long, so a pointer sweeping across a list fetches nothing. */
  delayMs?: number;
  once?: boolean;
  /** Honour the reader's data saver. */
  respectSaveData?: boolean;
  /** Injectable for tests. */
  saveData?: () => boolean;
};

const INTENT_EVENTS = ["pointerenter", "focusin", "touchstart"] as const;

function prefersSaveData(): boolean {
  const connection = (navigator as unknown as { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData === true;
}

export function onIntent(
  element: Pick<HTMLElement, "addEventListener" | "removeEventListener">,
  run: () => void,
  options: IntentOptions = {},
): () => void {
  const delay = options.delayMs ?? 80;
  const respect = options.respectSaveData ?? true;
  const check = options.saveData ?? prefersSaveData;
  let fired = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const trigger = () => {
    if (fired) return;
    if (respect && check()) return;
    fired = true;
    cleanup();
    timer = setTimeout(run, delay);
  };
  const cleanup = () => {
    for (const event of INTENT_EVENTS) element.removeEventListener(event, trigger);
    element.removeEventListener("pointerdown", trigger);
  };

  for (const event of INTENT_EVENTS) element.addEventListener(event, trigger);
  element.addEventListener("pointerdown", trigger);

  return () => {
    if (timer) clearTimeout(timer);
    cleanup();
  };
}

/**
 * Binds intent prefetch to the links a page will render, by attribute:
 * `<a data-prefetch="/product/12">`. One delegated listener on the container
 * covers a list that grows, which a per-link listener cannot.
 */
export function delegatePrefetch(options: {
  container: Pick<HTMLElement, "addEventListener" | "removeEventListener">;
  attribute: string;
  run: (key: string) => void;
  delayMs?: number;
}): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const handler = (event: Event) => {
    const target = event.target as HTMLElement | null;
    const holder = target?.closest?.(`[${options.attribute}]`) as HTMLElement | null;
    const key = holder?.getAttribute(options.attribute);
    if (!key) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => options.run(key), options.delayMs ?? 80);
  };
  for (const event of INTENT_EVENTS) options.container.addEventListener(event, handler);
  return () => {
    if (timer) clearTimeout(timer);
    for (const event of INTENT_EVENTS) options.container.removeEventListener(event, handler);
  };
}
