/**
 * The transport is the only thing in the package that touches the network, and
 * it is an interface so a test, a desktop shell or a server renderer can supply
 * its own. Headers come back lowercased so header lookups cannot miss on case.
 */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type HttpHeaders = Record<string, string>;

export type TransportRequest = {
  method: HttpMethod;
  url: string;
  headers: HttpHeaders;
  body?: unknown;
  signal?: AbortSignal;
};

export type TransportResponse = {
  status: number;
  headers: HttpHeaders;
  text: string;
};

export interface Transport {
  send(request: TransportRequest): Promise<TransportResponse>;
}

export type FetchLike = (input: string, init: RequestInit) => Promise<{
  status: number;
  headers: { forEach(callback: (value: string, key: string) => void): void };
  text(): Promise<string>;
}>;

function lower(headers: HttpHeaders): HttpHeaders {
  const out: HttpHeaders = {};
  for (const [key, value] of Object.entries(headers)) out[key.toLowerCase()] = value;
  return out;
}

export function createFetchTransport(fetchImpl?: FetchLike): Transport {
  return {
    async send(request) {
      const doFetch = fetchImpl ?? (globalThis.fetch as unknown as FetchLike | undefined);
      if (!doFetch) throw new Error("web-core: no fetch available; supply a transport.");
      const headers = lower(request.headers);
      const init: RequestInit = {
        method: request.method,
        headers,
        signal: request.signal,
      };
      if (request.body !== undefined) {
        init.body = JSON.stringify(request.body);
        if (!headers["content-type"]) headers["content-type"] = "application/json";
        init.headers = headers;
      }
      const response = await doFetch(request.url, init);
      const responseHeaders: HttpHeaders = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key.toLowerCase()] = value;
      });
      return { status: response.status, headers: responseHeaders, text: await response.text() };
    },
  };
}

/** A transport that answers from a table. Used by tests and by offline demos. */
export function createStubTransport(
  handler: (request: TransportRequest) => TransportResponse | Promise<TransportResponse>,
): Transport & { calls: TransportRequest[] } {
  const calls: TransportRequest[] = [];
  return {
    calls,
    async send(request) {
      calls.push(request);
      return handler(request);
    },
  };
}
