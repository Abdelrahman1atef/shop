import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";

/**
 * Password hashing with scrypt from the standard library.
 *
 * scrypt is memory-hard and ships with Node, so there is no native build to break in CI. The
 * stored form carries its own parameters, so raising the cost later verifies old hashes and
 * re-hashes them on the next successful sign-in rather than locking anyone out.
 */
const PARAMS = { N: 16384, r: 8, p: 1, keyLength: 64 } as const;

function scrypt(
  password: string,
  salt: string,
  keyLength: number,
  cost: number,
  blockSize: number,
  parallelisation: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      keyLength,
      { N: cost, r: blockSize, p: parallelisation },
      (error, key) => (error ? reject(error) : resolve(key)),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("base64url");
  const key = await scrypt(password, salt, PARAMS.keyLength, PARAMS.N, PARAMS.r, PARAMS.p);
  return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt, key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, n, r, p, salt, expected] = parts;
  const wanted = Buffer.from(expected, "base64url");
  const key = await scrypt(password, salt, wanted.length, Number(n), Number(r), Number(p));
  return key.length === wanted.length && timingSafeEqual(key, wanted);
}

/** True when a stored hash was made with weaker parameters than the current ones. */
export function needsRehash(stored: string): boolean {
  const parts = stored.split("$");
  return parts.length !== 6 || Number(parts[1]) < PARAMS.N;
}
