import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { AppScope } from "@shop/contract/identity";
import { ApiError, errors } from "../http/envelope.js";

/**
 * Server-side sessions, one cookie per app.
 *
 * The three apps keep independent sessions today (a customer session must not sign anyone into
 * the admin app), so the cookie carries the app in its name. In production the `__Host-` prefix
 * makes the cookie host-only and Secure; in development the apps are served over plain http on
 * one host, where a `__Host-` cookie would be dropped, so the name drops the prefix and keeps the
 * same path and flags.
 */
export const sessionCookieName = (app: AppScope, production: boolean) =>
  production ? `__Host-kc-${app}-session` : `kc-${app}-session`;

export const csrfCookieName = (app: AppScope, production: boolean) =>
  production ? `__Host-kc-${app}-csrf` : `kc-${app}-csrf`;

export const CSRF_HEADER = "x-csrf-token";

const DAY_MS = 24 * 60 * 60 * 1000;
/** The short staff session an unticked box gets: one working day. */
const STAFF_SESSION_MS = 8 * 60 * 60 * 1000;
/** The long session: a month. */
const LONG_SESSION_MS = 30 * DAY_MS;

/**
 * How long a session lives, decided here and nowhere else.
 *
 * A customer session is a month already, so the box changes nothing for a customer. A staff
 * session is one shift, and the box is what lifts it to a month. It is opt-in and off by default,
 * so a machine two people use keeps the shift unless somebody ticks it deliberately.
 */
export const sessionLifetimeMs = (app: AppScope, rememberMe = false) =>
  app === "customer" || rememberMe ? LONG_SESSION_MS : STAFF_SESSION_MS;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export type IssuedSession = {
  handle: string;
  csrf: string;
  sessionId: string;
  expiresAt: Date;
};

export async function createSession(
  prisma: PrismaClient,
  input: { userId: string; app: AppScope; rememberMe?: boolean; ip?: string; userAgent?: string },
): Promise<IssuedSession> {
  const handle = randomBytes(32).toString("base64url");
  const csrf = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + sessionLifetimeMs(input.app, input.rememberMe === true));
  const session = await prisma.session.create({
    data: {
      userId: input.userId,
      app: input.app.toUpperCase() as "CUSTOMER" | "ADMIN" | "SUPPLIER",
      handleHash: sha256(handle),
      csrfHash: sha256(csrf),
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
      expiresAt,
    },
  });
  return { handle, csrf, sessionId: session.id, expiresAt };
}

export type LiveSession = {
  id: string;
  userId: string;
  app: AppScope;
  role: string;
  expiresAt: Date;
};

/** The session a handle names, or null when it is unknown, revoked or expired. */
export async function readSession(
  prisma: PrismaClient,
  handle: string | undefined,
): Promise<LiveSession | null> {
  if (!handle) return null;
  const row = await prisma.session.findUnique({
    where: { handleHash: sha256(handle) },
    include: { user: true },
  });
  if (!row || row.revokedAt || row.expiresAt.getTime() <= Date.now()) return null;
  if (row.user.status !== "ACTIVE") return null;
  return {
    id: row.id,
    userId: row.userId,
    app: row.app.toLowerCase() as AppScope,
    role: row.user.role.toLowerCase(),
    expiresAt: row.expiresAt,
  };
}

export async function revokeSession(prisma: PrismaClient, sessionId: string): Promise<void> {
  await prisma.session.update({
    where: { id: sessionId },
    data: { revokedAt: new Date() },
  });
}

/**
 * The double-submit check: the CSRF cookie the browser holds must equal the header the app sent.
 * A cross-site form can send the cookie but cannot read it, so it cannot fill the header.
 */
export function assertCsrf(cookieValue: string | undefined, headerValue: string | string[] | undefined): void {
  const header = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (!cookieValue || !header) throw errors.forbidden("The request is missing its security token.");
  const a = Buffer.from(cookieValue);
  const b = Buffer.from(header);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw errors.forbidden("The request's security token is not valid.");
  }
}

export function sessionRequired(): never {
  throw new ApiError("UNAUTHENTICATED", "Sign in to continue.");
}
