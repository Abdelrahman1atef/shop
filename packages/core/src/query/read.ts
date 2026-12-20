import { queryClient } from "./query_client";
import type { Result } from "../result/result";
import type { Failure } from "../result/failure";

/**
 * Reads a repository through the query cache so repeated screens share one
 * fetch and every invalidation is a single call.
 */
export function readThrough<T>(
  key: readonly unknown[],
  load: () => Promise<Result<T, Failure>> | Result<T, Failure>,
): Promise<Result<T, Failure>> {
  return queryClient.fetchQuery({
    queryKey: key,
    queryFn: () => Promise.resolve(load()),
    staleTime: 0,
  });
}
