import { describe, expect, it } from "vitest";
import { createCoreConfig } from "../src/config/core_config";
import { createHttpClient } from "../src/http/client";
import { createStubTransport, type TransportRequest, type TransportResponse } from "../src/http/transport";
import { numberSchema, objectSchema, stringSchema, voidSchema } from "../src/http/schema";
import { isRetryable, parseRetryAfter, retryDelayMs } from "../src/http/retry";

const config = createCoreConfig({
  api: { baseUrl: "https://api.test/v1", timeoutMs: 50, getRetries: 2, retryBaseMs: 1, retryMaxMs: 5 },
});

const product = objectSchema({ id: stringSchema(), stock: numberSchema() });

function json(status: number, body: unknown, headers: Record<string, string> = {}): TransportResponse {
  return { status, headers, text: JSON.stringify(body) };
}

function clientWith(handler: (request: TransportRequest) => TransportResponse | Promise<TransportResponse>) {
  const transport = createStubTransport(handler);
  const sleeps: number[] = [];
  const events: unknown[] = [];
  const client = createHttpClient({
    config,
    transport,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    random: () => 0,
    now: () => 1_700_000_000_000,
    newRequestId: () => "req-fixed",
    onRequest: (event) => events.push(event),
  });
  return { client, transport, sleeps, events };
}

describe("typed client", () => {
  it("validates the body and keeps the transport facts a caller needs", async () => {
    const { client } = clientWith(() =>
      json(200, { id: "p1", stock: 4 }, { etag: 'W/"7"', "x-request-id": "srv-9", location: "/v1/products/p1" }),
    );
    const result = await client.get("products/p1", product);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.data).toEqual({ id: "p1", stock: 4 });
    expect(result.value.meta.etag).toBe('W/"7"');
    expect(result.value.meta.requestId).toBe("srv-9");
    expect(result.value.meta.location).toBe("/v1/products/p1");
    expect(result.value.meta.status).toBe(200);
  });

  it("rejects a body that does not match the contract instead of trusting it", async () => {
    const { client } = clientWith(() => json(200, { id: "p1", stock: "four" }));
    const result = await client.get("products/p1", product);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe("schema");
    expect(result.error.issues?.[0]?.path).toBe("stock");
  });

  it("rejects a non-JSON body rather than passing the text through", async () => {
    const { client } = clientWith(() => ({ status: 200, headers: {}, text: "<html>oops</html>" }));
    const result = await client.get("products/p1", product);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("schema");
  });

  it("unwraps the envelope only when the project says it has one", async () => {
    const { client } = clientWith(() => json(200, { status: true, message: "ok", data: { id: "p1", stock: 2 } }));
    const unwrapped = await client.get("products/p1", product, { envelope: true });
    expect(unwrapped.ok && unwrapped.value.data.stock).toBe(2);
    const wrapped = await client.get("products/p1", product);
    expect(wrapped.ok).toBe(false);
  });

  it("sends the request id, the conditional headers and the intent id", async () => {
    const { client, transport } = clientWith(() => json(200, { id: "p1", stock: 1 }));
    await client.get("products/p1", product, { ifMatch: 'W/"7"' });
    await client.post("orders", { lines: 1 }, product, { intentId: "intent-1" });
    expect(transport.calls[0]?.headers["if-match"]).toBe('W/"7"');
    expect(transport.calls[0]?.headers["x-request-id"]).toBe("req-fixed");
    expect(transport.calls[1]?.headers["idempotency-key"]).toBe("intent-1");
  });

  it("serialises the query and skips undefined values", async () => {
    const { client, transport } = clientWith(() => json(200, { id: "p1", stock: 1 }));
    await client.get("products/p1", product, { query: { page: 2, sort: "price", cursor: undefined } });
    expect(transport.calls[0]?.url).toBe("https://api.test/v1/products/p1?page=2&sort=price");
  });
});

describe("retry policy", () => {
  it("retries a GET on 503 and succeeds on the second attempt", async () => {
    let calls = 0;
    const { client, sleeps } = clientWith(() => {
      calls += 1;
      return calls === 1 ? json(503, { message: "busy" }) : json(200, { id: "p1", stock: 3 });
    });
    const result = await client.get("products/p1", product);
    expect(result.ok).toBe(true);
    expect(calls).toBe(2);
    expect(sleeps.length).toBe(1);
    if (result.ok) expect(result.value.meta.attempts).toBe(2);
  });

  it("stops at the configured number of retries", async () => {
    let calls = 0;
    const { client } = clientWith(() => {
      calls += 1;
      return json(503, { message: "busy" });
    });
    const result = await client.get("products/p1", product);
    expect(calls).toBe(3);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("server");
  });

  it("never retries a mutation, however it failed", async () => {
    let calls = 0;
    const { client } = clientWith(() => {
      calls += 1;
      return json(503, { message: "busy" });
    });
    const result = await client.post("orders", { lines: 1 }, product);
    expect(calls).toBe(1);
    expect(result.ok).toBe(false);
  });

  it("waits as long as Retry-After asks, past the backoff ceiling", async () => {
    let calls = 0;
    const { client, sleeps } = clientWith(() => {
      calls += 1;
      return calls === 1
        ? { status: 429, headers: { "retry-after": "2" }, text: "{}" }
        : json(200, { id: "p1", stock: 1 });
    });
    await client.get("products/p1", product);
    expect(sleeps[0]).toBe(2000);
    expect(calls).toBe(2);
  });

  it("treats a 4xx that is not retryable as final", async () => {
    let calls = 0;
    const { client } = clientWith(() => {
      calls += 1;
      return json(422, { message: "Stock changed." });
    });
    const result = await client.get("products/p1", product);
    expect(calls).toBe(1);
    if (!result.ok) expect(result.error.code).toBe("validation");
  });

  it("explains its own policy", () => {
    expect(isRetryable({ method: "GET", status: 503, retryStatuses: [429, 503], transportError: false })).toBe(true);
    expect(isRetryable({ method: "GET", status: 404, retryStatuses: [429, 503], transportError: false })).toBe(false);
    expect(isRetryable({ method: "POST", status: 503, retryStatuses: [429, 503], transportError: false })).toBe(false);
    expect(isRetryable({ method: "POST", retryStatuses: [429, 503], transportError: true })).toBe(false);
    expect(parseRetryAfter("1", 0)).toBe(1000);
    expect(parseRetryAfter(undefined, 0)).toBeUndefined();
    expect(retryDelayMs({ attempt: 1, baseMs: 100, maxMs: 1000, random: () => 0 })).toBe(100);
    expect(retryDelayMs({ attempt: 5, baseMs: 100, maxMs: 1000, random: () => 0 })).toBe(1000);
  });
});

describe("timeouts and cancellation", () => {
  it("reports a timeout as its own code, not a network error", async () => {
    const hanging = () => new Promise<TransportResponse>(() => {});
    const { client } = clientWith(hanging);
    const result = await client.post("orders", { lines: 1 }, product);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("timeout");
  });

  it("cancels when the caller's signal aborts, and says so", async () => {
    const controller = new AbortController();
    const { client } = clientWith(
      (request) =>
        new Promise<TransportResponse>((_, reject) => {
          request.signal?.addEventListener("abort", () =>
            reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
          );
        }),
    );
    const pending = client.get("products/p1", product, { signal: controller.signal });
    controller.abort();
    const result = await pending;
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("cancelled");
  });
});

describe("in-flight de-duplication", () => {
  it("makes one request when two callers ask for the same thing at once", async () => {
    let calls = 0;
    const { client } = clientWith(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json(200, { id: "p1", stock: 1 });
    });
    const [a, b] = await Promise.all([
      client.get("products/p1", product),
      client.get("products/p1", product),
    ]);
    expect(calls).toBe(1);
    expect(a.ok && b.ok).toBe(true);
  });

  it("does not merge two different resources", async () => {
    let calls = 0;
    const { client } = clientWith(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json(200, { id: "p1", stock: 1 });
    });
    await Promise.all([client.get("products/p1", product), client.get("products/p2", product)]);
    expect(calls).toBe(2);
  });

  it("lets one caller cancel without cancelling the other", async () => {
    const first = new AbortController();
    let calls = 0;
    const { client } = clientWith(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return json(200, { id: "p1", stock: 1 });
    });
    const cancelled = client.get("products/p1", product, { signal: first.signal });
    const kept = client.get("products/p1", product);
    first.abort();
    const cancelledResult = await cancelled;
    const keptResult = await kept;
    expect(calls).toBe(1);
    expect(cancelledResult.ok).toBe(false);
    expect(keptResult.ok).toBe(true);
  });

  it("never merges mutations, because two clicks are two orders", async () => {
    let calls = 0;
    const { client } = clientWith(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return json(200, { id: "p1", stock: 1 });
    });
    await Promise.all([
      client.post("orders", { line: 1 }, product),
      client.post("orders", { line: 1 }, product),
    ]);
    expect(calls).toBe(2);
  });
});

describe("conditional reads", () => {
  it("treats 304 as an answer for a conditional GET", async () => {
    const { client, transport } = clientWith(() => ({ status: 304, headers: {}, text: "" }));
    const result = await client.conditionalGet("products/p1", product, { etag: 'W/"7"' });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.meta.notModified).toBe(true);
      expect(result.value.data).toBeUndefined();
    }
    expect(transport.calls[0]?.headers["if-none-match"]).toBe('W/"7"');
  });

  it("treats an unexpected 304 as a conflict, not as data", async () => {
    const { client } = clientWith(() => ({ status: 304, headers: {}, text: "" }));
    const result = await client.get("products/p1", product);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("conflict");
  });

  it("accepts an empty body for a delete", async () => {
    const { client } = clientWith(() => ({ status: 204, headers: {}, text: "" }));
    const result = await client.delete("products/p1", voidSchema);
    expect(result.ok).toBe(true);
  });
});
