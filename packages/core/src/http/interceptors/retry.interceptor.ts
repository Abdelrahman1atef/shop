import type { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from "axios";
import { apiConfig } from "../config";

type RetryConfig = InternalAxiosRequestConfig & { retryCount?: number };

function retryable(error: AxiosError) {
  const status = error.response?.status;
  const idempotent = ["get", "head"].includes(
    (error.config?.method ?? "get").toLowerCase(),
  );
  if (!idempotent) return false;
  return (
    status === undefined || apiConfig.retryStatuses.includes(status as 429 | 503)
  );
}

/** GET retries only, never mutations. */
export function attachRetryInterceptor(client: AxiosInstance) {
  client.interceptors.response.use(undefined, async (error: AxiosError) => {
    const config = error.config as RetryConfig | undefined;
    if (!config || !retryable(error)) return Promise.reject(error);
    config.retryCount = config.retryCount ?? 0;
    if (config.retryCount >= apiConfig.getRetries) return Promise.reject(error);
    config.retryCount += 1;
    await new Promise((resolve) => setTimeout(resolve, 150 * config.retryCount!));
    return client.request(config);
  });
}
