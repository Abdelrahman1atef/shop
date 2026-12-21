import { Suspense, lazy, type ComponentType, type ReactNode } from "react";
import { ErrorBoundary } from "./error_boundary";

/**
 * A route that is downloaded when it is opened, and a boundary around it so a
 * chunk that fails to load shows a retry instead of a blank screen.
 */
export function createLazyRoute<P extends object>(options: {
  load: () => Promise<{ default: ComponentType<P> }>;
  fallback: ReactNode;
  errorFallback?: (error: Error, reset: () => void) => ReactNode;
}) {
  const Component = lazy(options.load);
  return function LazyRoute(props: P) {
    return (
      <ErrorBoundary
        fallback={
          options.errorFallback ??
          ((error, reset) => (
            <div role="alert">
              <p>{error.message}</p>
              <button type="button" onClick={reset}>
                Retry
              </button>
            </div>
          ))
        }
      >
        <Suspense fallback={options.fallback}>
          <Component {...props} />
        </Suspense>
      </ErrorBoundary>
    );
  };
}
