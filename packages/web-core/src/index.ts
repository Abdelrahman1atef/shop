/**
 * The public surface of the base, grouped by the layer each name belongs to.
 * Nothing here imports a shop type, a shop word, a currency or a locale: those
 * arrive through createCoreConfig and the adapters a consumer supplies.
 */

// result
export {
  andThen,
  combine,
  err,
  errorOf,
  fold,
  isErr,
  isOk,
  map,
  mapError,
  ok,
  partition,
  valueOr,
  type AsyncResult,
  type Result,
} from "./result/result";
export {
  defaultFailureKeys,
  failure,
  failureCodes,
  failureMessageKey,
  isCancellation,
  isRetryableFailure,
  type Failure,
  type FailureCode,
  type FieldIssue,
} from "./result/failure";
export { fromHttpStatus, isAbort, timeoutFailure, toFailure } from "./result/error_handler";

// config
export {
  createCoreConfig,
  defaultCoreConfig,
  languageProfile,
  storageKey,
  type ApiConfig,
  type CoreConfig,
  type DigitSet,
  type Direction,
  type LocaleProfile,
} from "./config/core_config";
export {
  createFormatters,
  formatPattern,
  wallClockParts,
  type WallClock,
  parseMinorUnits,
  sumMinorUnits,
  toDigitSet,
  type Formatters,
  type FormatOptions,
  type MoneyOptions,
} from "./config/formatters";

// http
export { createHttpClient, type ConditionalPayload, type HttpClient, type HttpClientOptions, type Payload, type RequestEvent, type RequestSpec, type ResponseMeta } from "./http/client";
export { createFetchTransport, createStubTransport, type HttpHeaders, type HttpMethod, type Transport, type TransportRequest, type TransportResponse } from "./http/transport";
export { arraySchema, booleanSchema, envelopeSchema, literalSchema, numberSchema, objectSchema, stringSchema, unknownSchema, voidSchema, type Schema, type SchemaIssue } from "./http/schema";
export { isIdempotent, isRetryable, parseRetryAfter, retryDelayMs, RETRY_AFTER_CEILING_MS } from "./http/retry";
export { createInFlight } from "./http/dedupe";

// cache
export { cacheKey, createQueryCache, type CacheEvent, type CacheSnapshot, type Loader, type QueryCache, type QueryCacheOptions, type ReadOptions } from "./cache/query_cache";
export { createIndexedDbPersistence, createLocalStoragePersistence, createMemoryPersistence, isSensitiveKey, persistable, safePersistence, type Persistence } from "./cache/persistence";
export { createCursorReader, createOffsetReader, dedupe, mergePages, type Page, type PagedResult } from "./cache/pagination";

// state
export { createStore, shallowEqual, type Selection, type Store, type StoreOptions } from "./state/store";
export { createMemo, deriveTotals, derived, derivedFrom, type Subscribable, type Totals } from "./state/derived";
export { closePanel, createPanelStore, createUiStore, openPanel, type PanelState, type UiStore } from "./state/ui_state";
export { allowedHome, assertHome, policyTable, statePolicy, type StateHome, type StateKind, type StateRule } from "./state/policy";

// url
export { canonicalSearch, createUrlState, historyModeFor, isDefaultState, readUrlState, writeUrlState, type HistoryLike, type HistoryMode, type ParamSpec, type ParamValue, type UrlSpec, type UrlState } from "./url/url_state";

// form
export { createForm, type FieldErrors, type FormController, type FormOptions, type FormState, type FormStatus, type UniqueCheck } from "./form/form_controller";

// util
export { debounce, type Debounced } from "./util/debounce";

// delivery
export { createRouteLoaders, rememberModule, type ModuleLoader, type RememberedLoader } from "./delivery/split";
export { delegatePrefetch, onIntent, type IntentOptions } from "./delivery/prefetch";
export { addHint, type HintKind } from "./delivery/hints";

// images
export { createPlan, fitWithin, formatBytes, sizes, srcSet, totalBytes, variantWidths, type ImageFormat, type ImagePlan, type Size } from "./images/pipeline";
export { createCanvasEncoder, encodeVariants, type EncodedVariant, type ImageEncoder, type ImageSource } from "./images/encode";
export { imageAttributes, reserveBox, solidPlaceholder, type ImageAttributes } from "./images/element";

// trust
export { createIntentStore, newIntentId, retrySafe, unknownOutcome, type IntentStore, type RetrySafeOptions } from "./trust/intent";
export { assertServerTotals, findClientPricing, PRICING_KEYS, rejectClientPricing, stripClientPricing } from "./trust/totals";

// telemetry
export { createTelemetry, FUNNEL_STEPS, type FunnelStep, type Telemetry, type TelemetryEvent } from "./telemetry/events";
export { createVitalsReporter, observeVitals, rateMetric, VITALS_THRESHOLDS, type Metric, type MetricName, type MetricRating, type VitalsReporter } from "./telemetry/vitals";

// guards
export { guardRules, type GuardRule } from "./guards/rules";
export { formatViolations, scanFiles, scanSource, type SourceFile, type Violation } from "./guards/scan";
