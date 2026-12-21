import { errors } from "./envelope.js";

/**
 * Strict request bodies, ported from dental-shop's `IdentityInput`.
 *
 * Three things there are worth carrying over exactly, because each one closes a real hole:
 * a body is only read when it is JSON, a body over the cap is refused rather than parsed, and a
 * payload that names the same key twice is refused instead of silently taking the last value —
 * which is how a request can mean one thing to the reader and another to whoever logged it.
 */
export const MAX_BODY_BYTES = 16 * 1024;

export function assertJsonBody(raw: string | undefined, contentType: string | undefined): unknown {
  if (!raw || raw === "") return {};
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    throw errors.validation("The request body is too large.");
  }
  if (!contentType || !contentType.toLowerCase().includes("application/json")) {
    throw errors.validation("Send the body as application/json.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw errors.validation("The request body is not valid JSON.");
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw errors.validation("The request body must be an object.");
  }
  assertNoDuplicateKeys(raw);
  return parsed;
}

/** Tokenises strings so an escaped key compares after decoding and punctuation in values is inert. */
export function assertNoDuplicateKeys(raw: string): void {
  const tokens = raw.match(/"(?:[^"\\]|\\.)*"|[{}\[\]:]/gs) ?? [];
  const scopes: Set<string>[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === "{" || token === "[") {
      scopes.push(new Set());
    } else if (token === "}" || token === "]") {
      scopes.pop();
    } else if (token.startsWith('"') && tokens[index + 1] === ":") {
      const key = JSON.parse(token) as string;
      const scope = scopes[scopes.length - 1];
      if (scope?.has(key)) throw errors.validation(`The request names "${key}" twice.`);
      scope?.add(key);
    }
  }
}
