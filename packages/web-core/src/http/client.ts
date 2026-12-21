import type { CoreConfig } from "../config/core_config";
import { failure, type Failure, type FieldIssue } from "../result/failure";
import { err, ok, type AsyncResult, type Result } from "../result/result";
import { fromHttpStatus, isAbort, toFailure } from "../result/error_handler";
import { createInFlight } from "./dedupe";
import { isIdempotent, isRetryable, parseRetryAfter, retryDelayMs } from "./retry";
import type { Schema } from "./schema";
import { createFetchTransport, type HttpHeaders, type HttpMethod, type Transport, type TransportResponse } from "./transport";

export type ResponseMeta = {
  status: number;
  /** Echoed by the server; also generated here so a support ticket has an id. */
  requestId?: string;
  etag?: string;
  location?: string;
  retryAfterMs?: number;
  /** How many transport attempts this answer took; 1 when it was first time. */
  attempts: number;
  notModified: boolean;
};

export type Payload<T> = { data: T; meta: ResponseMeta };
export type ConditionalPayload<T> = { data?: T; meta: ResponseMeta };

export type RequestSpec<T> = {
  method: HttpMethod;
  path: string;
  schema: Schema<T>;
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: HttpHeaders;
  signal?: AbortSignal;
  /** Sent as If-Match; a stale write comes back as a conflict failure. */
  ifMatch?: string;
  /** Unwraps the {status, message, data} envelope before validating. */
  envelope?: boolean;
  timeoutMs?: number;
  /** Sent as Idempotency-Key. One id per attempt, never one per retry. */
  intentId?: string;
  /** GET only, default true. */
  dedupe?: boolean;
  /** Internal: lets conditionalGet turn a 304 into an answer instead of a conflict. */
  acceptNotModified?: boolean;
};

export type RequestEvent = {
  method: HttpMethod;
  path: string;
  status?: number;
  attempts: number;
  durationMs: number;
  requestId?: string;
  failureCode?: string;
};

export type HttpClient = {
  request<T>(spec: RequestSpec<T>): AsyncResult<Payload<T>, Failure>;
  conditionalGet<T>(
    path: string,
    schema: Schema<T>,
    options?: Partial<RequestSpec<T>> & { etag?: string },
  ): AsyncResult<ConditionalPayload<T>, Failure>;
  get<T>(path: string, schema: Schema<T>, options?: Partial<RequestSpec<T>>): AsyncResult<Payload<T>, Failure>;
  post<T>(path: string, body: unknown, schema: Schema<T>, options?: Partial<RequestSpec<T>>): AsyncResult<Payload<T>, Failure>;
  put<T>(path: string, body: unknown, schema: Schema<T>, options?: Partial<RequestSpec<T>>): AsyncResult<Payload<T>, Failure>;
  patch<T>(path: string, body: unknown, schema: Schema<T>, options?: Partial<RequestSpec<T>>): AsyncResult<Payload<T>, Failure>;
  delete<T>(path: string, schema: Schema<T>, options?: Partial<RequestSpec<T>>): AsyncResult<Payload<T>, Failure>;
};

export type HttpClientOptions = {
  config: CoreConfig;
  transport?: Transport;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  newRequestId?: () => string;
  onRequest?: (event: RequestEvent) => void;
};

function queryString(query: RequestSpec<unknown>["query"]): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

function joinUrl(base: string, path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${base.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

const nonJson = Symbol.for("web-core.non-json");

function parseBody(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed === "") return undefined;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return nonJson;
  }
}

function messageOf(raw: unknown): string {
  if (typeof raw === "object" && raw !== null && "message" in raw) {
    const value = (raw as { message: unknown }).message;
    if (typeof value === "string") return value;
  }
  return "";
}

function schemaFailure(issues: FieldIssue[], status: number, requestId?: string): Failure {
  return failure("schema", "The response did not match the contract.", { status, requestId, issues });
}

/**
 * The typed client. Every response is validated, every failure is a Result, and
 * the headers a client must not drop (ETag, Location, Retry-After,
 * X-Request-ID) survive into `meta` instead of dying with the raw response.
 */
export function createHttpClient(options: HttpClientOptions): HttpClient {
  const { config } = options;
  const transport = options.transport ?? createFetchTransport();
  const now = options.now ?? (() => Date.now());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const random = options.random ?? Math.random;
  const newRequestId =
    options.newRequestId ?? (() => `req-${now().toString(36)}-${Math.floor(random() * 1e6).toString(36)}`);
  const inFlight = createInFlight<Payload<unknown>>();

  async function sendOnce<T>(
    spec: RequestSpec<T>,
    url: string,
    requestId: string,
  ): Promise<{ kind: "response"; response: TransportResponse } | { kind: "failure"; failure: Failure }> {
    const controller = new AbortController();
    let timedOut = false;
    const timeoutMs = spec.timeoutMs ?? config.api.timeoutMs;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const forwardAbort = () => controller.abort();
    if (spec.signal) {
      if (spec.signal.aborted) controller.abort();
      else spec.signal.addEventListener("abort", forwardAbort, { once: true });
    }
    const headers: HttpHeaders = {
      accept: "application/json",
      "x-request-id": requestId,
      ...(spec.headers ?? {}),
    };
    if (spec.ifMatch) headers["if-match"] = spec.ifMatch;
    if (spec.intentId) headers["idempotency-key"] = spec.intentId;
    let signalAbort: (() => void) | undefined;
    const aborted = new Promise<never>((_, reject) => {
      signalAbort = () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
      if (controller.signal.aborted) signalAbort();
      else controller.signal.addEventListener("abort", signalAbort, { once: true });
    });
    try {
      // Racing the transport matters: a transport that ignores its signal (a
      // polyfill, a stub, a shell wrapper) must still not hang the caller.
      const response = await Promise.race([
        transport.send({
          method: spec.method,
          url,
          headers,
          body: spec.body,
          signal: controller.signal,
        }),
        aborted,
      ]);
      return { kind: "response", response };
    } catch (thrown) {
      if (timedOut) {
        return {
          kind: "failure",
          failure: failure("timeout", `No answer within ${timeoutMs} ms.`, { cause: thrown }),
        };
      }
      if (isAbort(thrown) || spec.signal?.aborted) {
        return { kind: "failure", failure: failure("cancelled", "The request was cancelled.", { cause: thrown }) };
      }
      const problem = toFailure(thrown);
      return {
        kind: "failure",
        failure: failure("network", problem.message, { cause: thrown, requestId }),
      };
    } finally {
      clearTimeout(timer);
      if (signalAbort) controller.signal.removeEventListener("abort", signalAbort);
      spec.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  async function execute<T>(spec: RequestSpec<T>): AsyncResult<Payload<T>, Failure> {
    const started = now();
    const url = joinUrl(config.api.baseUrl, spec.path) + queryString(spec.query);
    const requestId = newRequestId();
    const maxRetries = isIdempotent(spec.method) ? Math.max(0, config.api.getRetries) : 0;
    let attempts = 0;
    let lastFailure: Failure | undefined;

    while (attempts <= maxRetries) {
      attempts += 1;
      const step = await sendOnce(spec, url, requestId);
      if (step.kind === "failure") {
        lastFailure = step.failure;
        // A cancelled request is the caller's decision: never retry it. A
        // timeout on an idempotent request is a network condition, so the
        // policy below decides; a timeout on a mutation never retries.
        if (step.failure.code === "cancelled") break;
        const retryable = isRetryable({
          method: spec.method,
          retryStatuses: config.api.retryStatuses,
          transportError: true,
        });
        if (retryable && attempts <= maxRetries) {
          await sleep(
            retryDelayMs({ attempt: attempts, baseMs: config.api.retryBaseMs, maxMs: config.api.retryMaxMs, random }),
          );
          continue;
        }
        break;
      }

      const { response } = step;
      const meta: ResponseMeta = {
        status: response.status,
        requestId: response.headers["x-request-id"] ?? requestId,
        etag: response.headers["etag"],
        location: response.headers["location"],
        retryAfterMs: parseRetryAfter(response.headers["retry-after"], now()),
        attempts,
        notModified: response.status === 304,
      };

      if (response.status >= 400) {
        const raw = parseBody(response.text);
        lastFailure = {
          ...fromHttpStatus(response.status, messageOf(raw), { requestId: meta.requestId }),
          retryAfterMs: meta.retryAfterMs,
        };
        const retryable = isRetryable({
          method: spec.method,
          status: response.status,
          retryStatuses: config.api.retryStatuses,
          transportError: false,
        });
        if (retryable && attempts <= maxRetries) {
          await sleep(
            retryDelayMs({
              attempt: attempts,
              baseMs: config.api.retryBaseMs,
              maxMs: config.api.retryMaxMs,
              retryAfterMs: meta.retryAfterMs,
              random,
            }),
          );
          continue;
        }
        break;
      }

      if (response.status === 304) return ok({ data: undefined as unknown as T, meta });

      const raw = parseBody(response.text);
      const value =
        spec.envelope && typeof raw === "object" && raw !== null && "data" in raw
          ? (raw as { data: unknown }).data
          : raw;
      const parsed = spec.schema.safeParse(value);
      if (!parsed.success) {
        return err(
          schemaFailure(
            parsed.error.issues.map((problem) => ({ path: problem.path.join("."), message: problem.message })),
            response.status,
            meta.requestId,
          ),
        );
      }
      return ok({ data: parsed.data, meta });
    }

    const problem = lastFailure ?? failure("unknown", "The request failed.");
    options.onRequest?.({
      method: spec.method,
      path: spec.path,
      status: problem.status,
      attempts,
      durationMs: now() - started,
      requestId: problem.requestId,
      failureCode: problem.code,
    });
    return err(problem);
  }

  async function request<T>(spec: RequestSpec<T>): AsyncResult<Payload<T>, Failure> {
    const dedupe = spec.method === "GET" && (spec.dedupe ?? true);
    const started = now();
    const key = `${spec.method} ${joinUrl(config.api.baseUrl, spec.path)}${queryString(spec.query)}`;
    // The shared request runs on its own controller, never on one caller's
    // signal: otherwise the first screen to leave the route would abort the
    // request the second screen is still waiting for.
    const run = dedupe
      ? inFlight.run(
          key,
          (signal) => execute({ ...spec, signal }) as AsyncResult<Payload<unknown>, Failure>,
          spec.signal,
        )
      : (execute(spec) as AsyncResult<Payload<unknown>, Failure>);
    const result = (await run) as Result<Payload<T>, Failure>;
    if (result.ok && result.value.meta.notModified && !spec.acceptNotModified) {
      // A 304 on a request that sent no If-None-Match means the caller is
      // talking to a cache it does not control; that is a conflict, not data.
      return err(
        failure("conflict", "Not modified; no representation was sent.", {
          status: 304,
          requestId: result.value.meta.requestId,
        }),
      );
    }
    if (result.ok) {
      options.onRequest?.({
        method: spec.method,
        path: spec.path,
        status: result.value.meta.status,
        attempts: result.value.meta.attempts,
        durationMs: now() - started,
        requestId: result.value.meta.requestId,
      });
    }
    return result;
  }

  return {
    request,
    async conditionalGet<T>(
      path: string,
      schema: Schema<T>,
      extra: Partial<RequestSpec<T>> & { etag?: string } = {},
    ): AsyncResult<ConditionalPayload<T>, Failure> {
      const result = await request({
        ...extra,
        path,
        schema,
        method: "GET",
        acceptNotModified: true,
        headers: { ...(extra.headers ?? {}), ...(extra.etag ? { "if-none-match": extra.etag } : {}) },
      });
      if (!result.ok) return result;
      // A 304 is an answer, not an error: report "nothing changed" as success.
      if (result.value.meta.notModified) return ok({ meta: result.value.meta });
      return ok({ data: result.value.data, meta: result.value.meta });
    },
    get: (path, schema, extra) => request({ method: "GET", path, schema, ...extra }),
    post: (path, body, schema, extra) => request({ method: "POST", path, body, schema, ...extra }),
    put: (path, body, schema, extra) => request({ method: "PUT", path, body, schema, ...extra }),
    patch: (path, body, schema, extra) => request({ method: "PATCH", path, body, schema, ...extra }),
    delete: (path, schema, extra) => request({ method: "DELETE", path, schema, ...extra }),
  };
}
