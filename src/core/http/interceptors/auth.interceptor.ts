import type { AxiosInstance } from "axios";

type TokenProvider = () => string | undefined;

let provider: TokenProvider = () => undefined;

/** The session owner supplies the token; core never reads storage itself. */
export function setAuthTokenProvider(next: TokenProvider) {
  provider = next;
}

export function attachAuthInterceptor(client: AxiosInstance) {
  client.interceptors.request.use((config) => {
    const token = provider();
    if (token) config.headers.set("Authorization", "Bearer " + token);
    return config;
  });
}
