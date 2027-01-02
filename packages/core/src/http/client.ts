import axios, { type AxiosInstance } from "axios";
import type { z } from "zod";
import { apiConfig } from "./config";
import { envelopeSchema } from "./generic_response";
import type { ApiConsumer, RequestOptions } from "./api_consumer";
import { attachRetryInterceptor } from "./interceptors/retry.interceptor";
import { err, ok, type AsyncResult } from "../result/result";
import { failure } from "../result/failure";
import { toFailure } from "../result/error_handler";

/**
 * Which app is asking. The API issues one session and one CSRF cookie per app, because the three
 * apps keep independent sessions: a customer session must not open the admin app.
 */
export type ApiApp = "customer" | "admin" | "supplier";

export function appForPath(pathname: string): ApiApp {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/supplier")) return "supplier";
  return "customer";
}

/** The readable half of the double submit, for the app the page belongs to. */
export function csrfTokenFor(app: ApiApp): string | undefined {
  if (typeof document === "undefined") return undefined;
  const name = app === "customer" ? "kc-customer-csrf" : `kc-${app}-csrf`;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

export const CSRF_HEADER = "X-CSRF-Token";

export function createHttpClient(baseUrl: string = apiConfig.baseUrl): AxiosInstance {
  const client = axios.create({
    baseURL: baseUrl,
    timeout: apiConfig.timeoutMs,
    // The session is an httpOnly cookie, so every request has to carry credentials; without this
    // the browser drops it and every read looks like a signed-out visitor.
    withCredentials: true,
    headers: { Accept: "application/json" },
  });
  client.interceptors.request.use((config) => {
    const method = (config.method ?? "get").toLowerCase();
    if (method !== "get" && method !== "head") {
      const app = appForPath(
        typeof window === "undefined" ? "/" : window.location.pathname,
      );
      const token = csrfTokenFor(app);
      if (token) config.headers.set(CSRF_HEADER, token);
    }
    return config;
  });
  attachRetryInterceptor(client);
  return client;
}

function statusFailure(status: number | undefined, message: string) {
  // A 401 that carries the server's own sentence (a wrong password, a locked account) is
  // shown as it was written; the generic line is only the fallback when there is none.
  if (status === 401) return failure("unavailable", message || "Sign in to continue.");
  if (status === 403) return failure("unavailable", "You cannot do that.");
  if (status === 404) return failure("unavailable", message || "Not found.");
  if (status === 409 || status === 412) return failure("conflict", message);
  if (status === 426) return failure("versionMismatch", message);
  if (status === 422) return failure("validation", message);
  if (status === 429) return failure("network", "Too many requests. Try again.");
  if (status !== undefined && status >= 500) {
    return failure("network", "The service is unavailable. Try again.");
  }
  return failure("unknown", message || "Request failed.");
}

/** axios-backed ApiConsumer: envelope unwrapping, schema validation, Result. */
export function createApiConsumer(client: AxiosInstance = createHttpClient()): ApiConsumer {
  async function send<T>(
    method: "get" | "post" | "put" | "patch" | "delete",
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: RequestOptions,
  ): AsyncResult<T> {
    try {
      const response = await client.request({
        method,
        url: path,
        data: body,
        signal: options?.signal,
        headers: options?.headers,
      });
      const parsed = envelopeSchema(schema).safeParse(response.data);
      if (!parsed.success) {
        return err(failure("unknown", "Unexpected response.", parsed.error));
      }
      if (!parsed.data.status) {
        return err(failure("validation", parsed.data.message));
      }
      return ok(parsed.data.data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message = (error.response?.data as { message?: string } | undefined)
          ?.message;
        return err(statusFailure(error.response?.status, message ?? error.message));
      }
      return err(toFailure(error));
    }
  }

  return {
    get: (path, schema, options) => send("get", path, undefined, schema, options),
    post: (path, body, schema, options) => send("post", path, body, schema, options),
    put: (path, body, schema, options) => send("put", path, body, schema, options),
    patch: (path, body, schema, options) => send("patch", path, body, schema, options),
    delete: (path, schema, options) => send("delete", path, undefined, schema, options),
  };
}
