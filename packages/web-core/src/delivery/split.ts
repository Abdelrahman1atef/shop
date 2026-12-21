/**
 * Route-level splitting without a framework: one module loader, remembered, so
 * a route that is prefetched and then opened is downloaded once.
 */
export type ModuleLoader<T> = () => Promise<T>;

export type RememberedLoader<T> = {
  load(): Promise<T>;
  prefetch(): void;
  loaded(): boolean;
};

export function rememberModule<T>(load: ModuleLoader<T>): RememberedLoader<T> {
  let promise: Promise<T> | undefined;
  return {
    load() {
      promise ??= load();
      return promise;
    },
    prefetch() {
      promise ??= load();
      // A prefetch that fails must not poison the route: drop it and let the
      // real navigation try again.
      void promise.catch(() => {
        promise = undefined;
      });
    },
    loaded() {
      return promise !== undefined;
    },
  };
}

/**
 * The admin bundle must not ship to the storefront. A route table built from
 * these loaders is what makes that structural instead of a habit.
 */
export function createRouteLoaders<T extends Record<string, ModuleLoader<unknown>>>(routes: T) {
  const remembered = new Map<keyof T, RememberedLoader<unknown>>();
  return {
    load<K extends keyof T>(route: K): Promise<Awaited<ReturnType<T[K]>>> {
      let loader = remembered.get(route);
      if (!loader) {
        loader = rememberModule(routes[route]);
        remembered.set(route, loader);
      }
      return loader.load() as Promise<Awaited<ReturnType<T[K]>>>;
    },
    prefetch(route: keyof T) {
      let loader = remembered.get(route);
      if (!loader) {
        loader = rememberModule(routes[route]);
        remembered.set(route, loader);
      }
      loader.prefetch();
    },
    prefetched(): (keyof T)[] {
      return [...remembered.keys()];
    },
  };
}
