/**
 * Debounce, with the two handles a search box actually needs: cancel when the
 * component goes away, and flush when the reader presses Enter instead of
 * waiting.
 */
export type Debounced<Args extends unknown[]> = {
  (...args: Args): void;
  cancel(): void;
  flush(): void;
  pending(): boolean;
};

export function debounce<Args extends unknown[]>(run: (...args: Args) => void, waitMs = 300): Debounced<Args> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastArgs: Args | undefined;

  const debounced = (...args: Args) => {
    lastArgs = args;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      const call = lastArgs;
      lastArgs = undefined;
      if (call) run(...call);
    }, waitMs);
  };

  return Object.assign(debounced, {
    cancel() {
      if (timer) clearTimeout(timer);
      timer = undefined;
      lastArgs = undefined;
    },
    flush() {
      if (timer) clearTimeout(timer);
      timer = undefined;
      const call = lastArgs;
      lastArgs = undefined;
      if (call) run(...call);
    },
    pending: () => timer !== undefined,
  });
}
