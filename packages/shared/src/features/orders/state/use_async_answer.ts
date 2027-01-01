import { useEffect, useState } from "react";
import { err, type MaybeAsyncResult, type Result } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import type { Failure } from "@shop/core/result/failure";

/**
 * A read that may answer now or later, as one state a screen can render.
 *
 * The demo store answers synchronously and the API answers with a promise, and a screen that
 * only handled the synchronous half showed its loading state forever: the promise settled, the
 * answer arrived, and nothing was listening. That is the worst of the three states, because it
 * tells the buyer nothing and never ends. `null` is "no answer yet"; a failure arrives as a
 * failure and the screen says so.
 */
export function useAsyncAnswer<T>(
  read: () => MaybeAsyncResult<T>,
  deps: readonly unknown[],
): Result<T, Failure> | null {
  const [answer, setAnswer] = useState<Result<T, Failure> | null>(null);
  useEffect(() => {
    let live = true;
    const result = read();
    if (result instanceof Promise) {
      setAnswer(null);
      void result.then(
        (settled) => {
          if (live) setAnswer(settled);
        },
        // The repository settles its own failures, so this is the belt to that braces: a
        // rejection nobody handles is an unhandled rejection, and a screen that shows nothing
        // is the state this hook exists to end.
        (error: unknown) => {
          if (live) setAnswer(err(toFailure(error)));
        },
      );
    } else {
      setAnswer(result);
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return answer;
}
