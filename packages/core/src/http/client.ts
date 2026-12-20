import axios, { type AxiosInstance } from "axios";
import type { z } from "zod";
import { apiConfig } from "./config";
import { envelopeSchema } from "./generic_response";
import type { ApiConsumer, RequestOptions } from "./api_consumer";
import { attachAuthInterceptor } from "./interceptors/auth.interceptor";
import { attachRetryInterceptor } from "./interceptors/retry.interceptor";
import { err, ok, type AsyncResult } from "../result/result";
import { failure } from "../result/failure";
import { toFailure } from "../result/error_handler";

export function createHttpClient(baseUrl: string = apiConfig.baseUrl): AxiosInstance {
  const client = axios.create({
    baseURL: baseUrl,
    timeout: apiConfig.timeoutMs,
    headers: { Accept: "application/json" },
  });
  attachAuthInterceptor(client);
  attachRetryInterceptor(client);
  return client;
}

function statusFailure(status: number | undefined, message: string) {
  if (status === 401) return failure("unavailable", "Sign in to continue.");
  if (status === 403) return failure("unavailable", "You cannot do that.");
  if (status === 404) return failure("unavailable", message || "Not found.");
  if (status === 409 || status === 412) return failure("conflict", message);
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
