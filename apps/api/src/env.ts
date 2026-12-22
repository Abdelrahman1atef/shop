import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

/**
 * Reads `apps/api/.env` when it exists, so `npm run api:dev` works on a fresh clone without
 * anybody exporting variables in a Windows shell. A value already in the environment wins: the
 * file is a development convenience, not a way to override a deployment.
 */
function loadDotEnv(): void {
  const path = resolve(process.cwd(), ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key] !== undefined) continue;
    process.env[key] = raw.replace(/^["']|["']$/g, "");
  }
}

/**
 * The API's own configuration. Parsed once at boot and never read from `process.env` anywhere
 * else, so a missing variable is a startup failure with a named field rather than a request that
 * fails later in a way nobody can trace.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default("127.0.0.1"),
  DATABASE_URL: z.string().min(1),
  /** Signs the session handle cookie. Required in production, generated in development. */
  SESSION_SECRET: z.string().min(32).optional(),
  /** Where the three apps are served from in development, for credentialed CORS. */
  WEB_ORIGIN: z.string().default("http://127.0.0.1:5170"),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

export type Env = z.infer<typeof envSchema>;

export function readEnv(source: NodeJS.ProcessEnv = process.env): Env {
  loadDotEnv();
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const fields = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid API configuration — ${fields}`);
  }
  if (parsed.data.NODE_ENV === "production" && !parsed.data.SESSION_SECRET) {
    throw new Error("Invalid API configuration — SESSION_SECRET: required in production");
  }
  return parsed.data;
}
