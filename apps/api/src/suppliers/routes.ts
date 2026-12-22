import { createHash, randomBytes } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { PrismaClient } from "@prisma/client";
import {
  acceptInviteSchema,
  inviteSchema,
  type InviteView,
  type SessionView,
} from "@shop/contract/identity";
import { errors, ok } from "../http/envelope.js";
import { assertJsonBody } from "../http/input.js";
import { assertWithinLimit } from "../http/rate_limit.js";
import { hashPassword } from "../auth/password.js";
import { requireSession, setSessionCookies } from "../auth/routes.js";
import { createSession } from "../auth/session.js";
import type { Env } from "../env.js";

/**
 * F1.2: a supplier is invited by an admin, accepts the invitation, sets a password and signs in
 * to the supplier app, scoped to that one supplier.
 *
 * The token is stored as a hash, never in the clear: the row is the proof that an invitation was
 * sent, not a copy of the link. It is shown once, in the response to the admin who sent it, and
 * the API sends no email yet — the admin passes it on until the mail step lands.
 *
 * Inviting is an admin action, so it needs an admin session. The permission codes that will
 * narrow this to `suppliers.invite` are not wired to routes yet; when they are, this is one of
 * the routes they guard.
 */

const INVITE_TTL_DAYS = 7;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function registerSupplierRoutes(app: FastifyInstance, prisma: PrismaClient, env: Env): void {
  app.post<{ Params: { supplierId: string } }>(
    "/api/v1/admin/suppliers/:supplierId/invite",
    async (request, reply) => {
      const session = await requireSession(prisma, request, env.NODE_ENV === "production", "admin");
      if (session.role !== "admin") throw errors.forbidden("Only an admin can invite a supplier.");

      const body = assertJsonBody(request.body as string, request.headers["content-type"]);
      const parsed = inviteSchema.safeParse({
        ...(body as Record<string, unknown>),
        supplierId: request.params.supplierId,
      });
      if (!parsed.success) {
        throw errors.validation(
          parsed.error.issues
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
            .join("; "),
        );
      }
      const input = parsed.data;

      const supplier = await prisma.supplier.findUnique({ where: { id: input.supplierId } });
      if (!supplier) throw errors.notFound("No such supplier.");

      const existing = await prisma.user.findUnique({ where: { email: input.email } });
      if (existing) {
        throw errors.conflict("An account with that email already exists.");
      }

      const token = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

      const invite = await prisma.$transaction(async (tx) => {
        // Re-inviting the same person for the same supplier supersedes the earlier link: the old
        // token stops working the moment a new one exists, so only one invitation is live.
        await tx.invite.updateMany({
          where: {
            email: input.email,
            supplierId: input.supplierId,
            acceptedAt: null,
            expiresAt: { gt: new Date() },
          },
          data: { expiresAt: new Date() },
        });
        return tx.invite.create({
          data: {
            email: input.email,
            supplierId: input.supplierId,
            memberRole: input.memberRole,
            tokenHash: hashToken(token),
            invitedById: session.userId,
            expiresAt,
          },
        });
      });

      const view: InviteView = {
        id: invite.id,
        email: invite.email,
        supplierId: invite.supplierId,
        memberRole: invite.memberRole as InviteView["memberRole"],
        expiresAt: invite.expiresAt.toISOString(),
        token,
      };
      return reply.code(201).send(ok(view, "Invitation created."));
    },
  );

  app.post("/api/v1/auth/invite/accept", async (request, reply) => {
    // A token is a password: the limit is per network so guessing one costs time.
    assertWithinLimit(`invite-accept:${request.ip}`, 10, 60);
    const body = assertJsonBody(request.body as string, request.headers["content-type"]);
    const parsed = acceptInviteSchema.safeParse(body);
    if (!parsed.success) {
      throw errors.validation(
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
      );
    }
    const input = parsed.data;

    const invite = await prisma.invite.findUnique({ where: { tokenHash: hashToken(input.token) } });
    if (!invite) throw errors.notFound("This invitation link is not valid.");
    if (invite.acceptedAt) throw errors.gone("This invitation has already been used.");
    if (invite.expiresAt.getTime() <= Date.now()) {
      throw errors.gone("This invitation has expired. Ask for a new one.");
    }

    const existing = await prisma.user.findUnique({ where: { email: invite.email } });
    if (existing) throw errors.conflict("An account with that email already exists.");

    const passwordHash = await hashPassword(input.password);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: invite.email,
          role: "SUPPLIER",
          status: "ACTIVE",
          passwordHash,
        },
      });
      await tx.supplierMember.create({
        data: { userId: user.id, supplierId: invite.supplierId, role: invite.memberRole },
      });
      // Accepting twice cannot create a second member: the invite is spent in the same
      // transaction that creates the person, so the second attempt finds it used.
      await tx.invite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });
      return user;
    });

    const issued = await createSession(prisma, {
      userId: created.id,
      app: "supplier",
      ip: request.ip,
      userAgent: request.headers["user-agent"],
    });
    setSessionCookies(reply, env, "supplier", issued);
    await prisma.user.update({ where: { id: created.id }, data: { lastLoginAt: new Date() } });

    const row = await prisma.user.findUniqueOrThrow({
      where: { id: created.id },
      include: { customer: true, supplierMember: { include: { supplier: true } } },
    });
    const supplier = row.supplierMember?.supplier;
    const view: SessionView = {
      userId: row.id,
      role: "supplier",
      app: "supplier",
      name: supplier?.name ?? row.email,
      nameAr: supplier?.nameAr,
      email: row.email,
      phone: row.phone ?? undefined,
      supplierId: row.supplierMember?.supplierId,
      permissions: [],
      signedInAt: new Date().toISOString(),
      expiresAt: issued.expiresAt.toISOString(),
    };
    return ok(view, "Invitation accepted.");
  });
}
