import type { z } from "zod";
import type { AsyncResult } from "../result/result";

export type RequestOptions = {
  signal?: AbortSignal;
  headers?: Record<string, string>;
};

/** Every feature talks to the network through this contract, never axios. */
export interface ApiConsumer {
  get<T>(path: string, schema: z.ZodType<T>, options?: RequestOptions): AsyncResult<T>;
  post<T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: RequestOptions,
  ): AsyncResult<T>;
  put<T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: RequestOptions,
  ): AsyncResult<T>;
  patch<T>(
    path: string,
    body: unknown,
    schema: z.ZodType<T>,
    options?: RequestOptions,
  ): AsyncResult<T>;
  delete<T>(path: string, schema: z.ZodType<T>, options?: RequestOptions): AsyncResult<T>;
}
