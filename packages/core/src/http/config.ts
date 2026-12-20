export const apiConfig = {
  baseUrl: "/api/v1",
  timeoutMs: 15_000,
  getRetries: 2,
  retryStatuses: [429, 503],
} as const;
