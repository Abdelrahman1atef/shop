import type { FastifyInstance, FastifyRequest } from "fastify";
import type { PrismaClient } from "@prisma/client";
import {
  ORDER_CONTRACT_VERSION,
  orderRequestSchema,
  type OrderList,
} from "@shop/contract/orders";
import { pageQuerySchema } from "@shop/contract/pagination";
import { errors, ok } from "../http/envelope.js";
import { assertJsonBody } from "../http/input.js";
import { assertWithinLimit } from "../http/rate_limit.js";
import { runIdempotent } from "../http/guards.js";
import { requireSession } from "../auth/routes.js";
import { assertCsrf, csrfCookieName, CSRF_HEADER } from "../auth/session.js";
import { orderInclude, projectOrder } from "./project.js";
import { placeOrder } from "./write.js";
import type { Env } from "../env.js";

/**
 * F2.6: the order, on the server.
 *
 * Placing an order is the one write in this slice that changes what the shop holds: stock, a
 * sales count, an order, its shipments and its lines. It is one transaction, it is idempotent
 * under a key so a double submit cannot become two orders, and it prices everything from the
 * catalogue rather than from the request.
 *
 * Reading is scoped to the buyer: an order is returned only to the customer it belongs to, and
 * an order that belongs to somebody else answers exactly as an order that does not exist.
 */

/** The first value of a header, trimmed, or nothing. Fastify hands back an array for a repeat. */
function headerValue(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;
  const trimmed = first?.trim();
  return trimmed ? trimmed : undefined;
}

export function registerOrderRoutes(
  app: FastifyInstance,
  prisma: PrismaClient,
  env: Env,
): void {
  const production = env.NODE_ENV === "production";

  /**
   * The customer behind the request.
   *
   * The buyer is never named by the body: it comes from the session cookie, so a request cannot
   * place an order in somebody else's name. A blocked account is refused here, which is the
   * server-side twin of the storefront's phone-number block.
   */
  async function buyer(request: FastifyRequest) {
    const session = await requireSession(prisma, request, production, "customer");
    const profile = await prisma.customerProfile.findUnique({
      where: { userId: session.userId },
    });
    if (!profile) throw errors.forbidden("Only a customer account can place an order.");
    if (profile.status === "BLOCKED") {
      throw errors.forbidden("This account cannot place orders. Contact the store.");
    }
    return { session, profile };
  }

  /**
   * The order request, refused before anything is priced if the client and the server disagree
   * about what an order request means. A stale tab is told to reload, and support can tell this
   * refusal from a cart that genuinely changed by its code alone.
   */
  function assertContractVersion(body: { contractVersion?: number }): void {
    if (body.contractVersion === ORDER_CONTRACT_VERSION) return;
    throw errors.versionMismatch(
      "This page is out of date. Reload it and place the order again.",
    );
  }

  app.post("/api/v1/orders", async (request, reply) => {
    const { session, profile } = await buyer(request);
    // Every accepted request can hold offer row locks for as long as its transaction runs, so a
    // loop of them is a way to stop other buyers from checking out. Twenty a minute is far more
    // than one person orders and far less than a lock-starvation attempt needs.
    assertWithinLimit(`orders:${session.userId}`, 20, 60);
    // The double submit the cookie pair exists for: a form posted from another site carries the
    // cookie but cannot read it, so it cannot send this header.
    assertCsrf(
      request.cookies[csrfCookieName("customer", production)],
      request.headers[CSRF_HEADER],
    );

    const body = assertJsonBody(request.body as string, request.headers["content-type"]);
    const parsed = orderRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw errors.validation(
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "),
      );
    }
    const input = parsed.data;
    // Before the key is claimed and before anything is priced: a stale client is refused on its
    // version, not on a total that may coincidentally match.
    assertContractVersion(input);

    // The owner settled the methods on 21 December: cash on delivery, Vodafone Cash, InstaPay.
    // The database carries that decision and `packages/contract/src/orders.ts` still says
    // COD or TRANSFER, so the contract is the side to change. Until it does, a request that asks
    // for a transfer is refused rather than quietly written as a method it is not.
    if (input.paymentMethod !== "COD") {
      throw errors.validation(
        "Only cash on delivery can be chosen yet. The payment methods are not settled in the contract: it names COD and TRANSFER, the shop has COD, VODAFONE_CASH and INSTAPAY.",
      );
    }

    const result = await runIdempotent(
      prisma,
      {
        key: headerValue(request.headers["idempotency-key"]),
        route: "POST /api/v1/orders",
        userId: session.userId,
        body,
      },
      async ({ settle }) => {
        // The order, its answer and the idempotency row commit together: a failure after the
        // commit cannot leave a key that looks unused next to an order that exists.
        const order = await placeOrder(prisma, {
          profileId: profile.id,
          request: input,
          settlement: { settle },
        });
        return { status: 201, body: ok(order, "Order placed.") };
      },
    );
    return reply.code(result.status).send(result.body);
  });

  app.get("/api/v1/orders", async (request) => {
    const { profile } = await buyer(request);
    const query = pageQuerySchema.safeParse(request.query ?? {});
    const { page, perPage } = query.success ? query.data : { page: 1, perPage: 24 };
    const where = { customerId: profile.id };
    const [rows, total] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        include: orderInclude,
      }),
      prisma.order.count({ where }),
    ]);
    const body: OrderList = { orders: rows.map(projectOrder), total };
    return ok(body);
  });

  app.get<{ Params: { id: string } }>("/api/v1/orders/:id", async (request) => {
    const { profile } = await buyer(request);
    const row = await prisma.order.findFirst({
      where: { id: request.params.id, customerId: profile.id },
      include: orderInclude,
    });
    // Somebody else's order is not "forbidden": telling a caller that an id exists and is not
    // theirs is telling them something about another person's shopping.
    if (!row) throw errors.notFound("No such order.");
    return ok(projectOrder(row));
  });
}
