import { createLazyRoute } from "../src/react/lazy_route";
import { ErrorBoundary } from "../src/react/error_boundary";
import { createVitalsReporter, observeVitals } from "../src/telemetry/vitals";
import { telemetry } from "./app.client";

/**
 * The shell: one boundary outside the providers, one lazy route, and the vitals
 * reporter wired to the same telemetry the rest of the app uses.
 */
const CatalogRoute = createLazyRoute<{ category?: string }>({
  load: async () => ({ default: (await import("./product-list")).ProductList }),
  fallback: <p>Loading catalogue…</p>,
});

export function reportVitals(): () => void {
  const reporter = createVitalsReporter({
    onMetric: (metric) =>
      telemetry.track("web_vital", { name: metric.name, value: metric.value, rating: metric.rating }),
  });
  if (typeof PerformanceObserver === "undefined") return () => {};
  return observeVitals({
    reporter,
    createObserver: (callback) =>
      new PerformanceObserver((list) =>
        callback(
          list.getEntries() as unknown as { entryType?: string; value?: number; hadRecentInput?: boolean }[],
        ),
      ),
  });
}

export function App({ category }: { category?: string }) {
  return (
    <ErrorBoundary
      fallback={(error, reset) => (
        <div role="alert">
          <p>{error.message}</p>
          <button type="button" onClick={reset}>
            Try again
          </button>
        </div>
      )}
      onError={(error) => telemetry.track("ui_error", { message: error.message })}
    >
      <CatalogRoute category={category} />
    </ErrorBoundary>
  );
}
