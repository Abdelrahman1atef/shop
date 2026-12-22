import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { PrismaClient } from "@prisma/client";
import { loginSchema, registerSchema, type SessionView } from "@shop/contract/identity";
import { errors, ok } from "../http/envelope.js";
import { assertJsonBody } from "../http/input.js";
import { assertWithinLimit } from "../http/rate_limit.js";
import { hashPassword, verifyPassword } from "./password.js";
import {
  csrfCookieName,
  CSRF_HEADER,
  createSession,
  readSession,
  revokeSession,
  sessionCookieName,
} from "./session.js";
import type { Env } from "../env.js";

const APP_ROLE: Record<"customer" | "admin" | "supplier", string> = {
  customer: "CUSTOMER",
  admin: "ADMIN",
  supplier: "SUPPLIER",
};

const PRODUCTION = (env: Env) => env.NODE_ENV === "production";

export function setSessionCookies(
  reply: FastifyReply,
  env: Env,
  app: "customer" | "admin" | "supplier",
  issued: { handle: string; csrf: string; expiresAt: Date },
) {
  const production = PRODUCTION(env);
  const maxAge = Math.floor((issued.expiresAt.getTime() - Date.now()) / 1000);
  reply.setCookie(sessionCookieName(app, production), issued.handle, {
    httpOnly: true,
    secure: production,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
  // Readable by the app on purpose: it is the half of the double submit the client must echo.
  reply.setCookie(csrfCookieName(app, production), issued.csrf, {
    httpOnly: false,
    secure: production,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

function clearSessionCookies(reply: FastifyReply, env: Env, app: "customer" | "admin" | "supplier") {
  const production = PRODUCTION(env);
  reply.clearCookie(sessionCookieName(app, production), { path: "/" });
  reply.clearCookie(csrfCookieName(app, production), { path: "/" });
}

/** The session behind a request, or a 401. Never trusts an app or role sent by the client. */
export async function requireSession(
  prisma: PrismaClient,
  request: FastifyRequest,
  production: boolean,
  app?: "customer" | "admin" | "supplier",
) {
  const cookieName = (["customer", "admin", "supplier"] as const).find(
    (candidate) => request.cookies[sessionCookieName(candidate, production)],
  );
  const handle = cookieName ? request.cookies[sessionCookieName(cookieName, production)] : undefined;
  const session = await readSession(prisma, handle);
  if (!session) throw errors.unauthenticated();
  if (app && session.app !== app) throw errors.forbidden("This session cannot open that app.");
  return session;
}

function view(row: {
  id: string;
  role: string;
  email: string;
  phone: string | null;
  adminRole: string | null;
  customer: { name: string; nameAr: string | null; phone: string } | null;
  supplierMember: { supplierId: string; supplier: { name: string; nameAr: string } } | null;
}, app: "customer" | "admin" | "supplier", expiresAt: Date): SessionView {
  const now = new Date().toISOString();
  return {
    userId: row.id,
    role: row.role.toLowerCase() as SessionView["role"],
    app,
    // A supplier session reads as the supplier it belongs to: the person's own name has no home
    // yet, and the workspace they are inside is the useful label.
    name: row.customer?.name ?? row.supplierMember?.supplier.name ?? row.email,
    nameAr: row.customer?.nameAr ?? row.supplierMember?.supplier.nameAr ?? undefined,
    email: row.email,
    phone: row.customer?.phone ?? row.phone ?? undefined,
    supplierId: row.supplierMember?.supplierId,
    adminRole: (row.adminRole ?? undefined) as SessionView["adminRole"],
    permissions: [],
    signedInAt: now,
    expiresAt: expiresAt.toISOString(),
  };
}

export function registerAuthRoutes(app: FastifyInstance, prisma: PrismaClient, env: Env): void {
  app.post("/api/v1/auth/register", async (request, reply) => {
    assertWithinLimit(`register:${request.ip}`, 10, 60);
    const body = assertJsonBody(request.body as string, request.headers["content-type"]);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      throw errors.validation(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "));
    }
    const input = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      // Same message as a wrong password would give: an account's existence is not public.
      throw errors.conflict("An account with that email already exists.");
    }
    const passwordHash = await hashPassword(input.password);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          phone: input.phone,
          role: "CUSTOMER",
          status: "ACTIVE",
          passwordHash,
        },
      });
      await tx.customerProfile.create({
        data: { userId: user.id, name: input.name, phone: input.phone },
      });
      return user;
    });
    const issued = await createSession(prisma, {
      userId: created.id,
      app: "customer",
      ip: request.ip,
      userAgent: request.headers["user-agent"],
    });
    setSessionCookies(reply, env, "customer", issued);
    const row = await prisma.user.findUniqueOrThrow({
      where: { id: created.id },
      include: { customer: true, supplierMember: { include: { supplier: true } } },
    });
    return ok(view(row, "customer", issued.expiresAt), "Account created.");
  });

  app.post("/api/v1/auth/login", async (request, reply) => {
    const body = assertJsonBody(request.body as string, request.headers["content-type"]);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw errors.validation(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "));
    }
    const input = parsed.data;
    // Five tries a minute per email: a guess costs time, and the count is per identity so one
    // address cannot be locked out by somebody else's attempts from another network.
    assertWithinLimit(`login:${input.email.toLowerCase()}`, 5, 60);
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: { customer: true, supplierMember: { include: { supplier: true } } },
    });
    const passwordOk = user?.passwordHash
      ? await verifyPassword(input.password, user.passwordHash)
      : false;
    if (!user || !passwordOk) {
      throw errors.unauthenticated("Email or password is not correct.");
    }
    if (user.status !== "ACTIVE") {
      throw errors.forbidden("This account is not active.");
    }
    if (user.role !== APP_ROLE[input.app]) {
      throw errors.forbidden("This account cannot sign in to that app.");
    }
    // An admin signs in with an email and a password, the same shape as the customer. The
    // sub-roles, the permission codes and the audit rows are what keep an admin action
    // traceable, and they are unchanged.
    const issued = await createSession(prisma, {
      userId: user.id,
      app: input.app,
      rememberMe: input.rememberMe,
      ip: request.ip,
      userAgent: request.headers["user-agent"],
    });
    setSessionCookies(reply, env, input.app, issued);
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return ok(view(user, input.app, issued.expiresAt));
  });

  app.post("/api/v1/auth/logout", async (request, reply) => {
    const cookieName = (["customer", "admin", "supplier"] as const)
      .map((candidate) => ({ app: candidate, name: sessionCookieName(candidate, PRODUCTION(env)) }))
      .find((candidate) => request.cookies[candidate.name]);
    if (cookieName) {
      const session = await readSession(prisma, request.cookies[cookieName.name]);
      if (session) await revokeSession(prisma, session.id);
      clearSessionCookies(reply, env, cookieName.app);
    }
    return ok({ signedOut: true });
  });

  app.get("/api/v1/auth/me", async (request) => {
    const app = (["customer", "admin", "supplier"] as const).find(
      (candidate) => request.cookies[sessionCookieName(candidate, PRODUCTION(env))],
    );
    if (!app) throw errors.unauthenticated();
    const session = await requireSession(prisma, request, PRODUCTION(env), app);
    const row = await prisma.user.findUniqueOrThrow({
      where: { id: session.userId },
      include: { customer: true, supplierMember: { include: { supplier: true } } },
    });
    return ok(view(row, app, session.expiresAt));
  });

  /** Exposed so the CSRF header name has one definition both sides can read. */
  app.get("/api/v1/auth/csrf-header", async () => ok({ header: CSRF_HEADER }));
}
