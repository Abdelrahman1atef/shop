import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import cookie from "@fastify/cookie";
import { failure, httpStatusForCode } from "@shop/contract/envelope";
import { ApiError, ok } from "./http/envelope.js";
import { registerAuthRoutes } from "./auth/routes.js";
import { registerSupplierRoutes } from "./suppliers/routes.js";
import { registerCatalogRoutes } from "./catalog/routes.js";
import { registerProductRoutes } from "./catalog/products.js";
import { registerOrderRoutes } from "./orders/routes.js";
import { db } from "./db.js";
import type { Env } from "./env.js";

/**
 * The server, as far as this milestone goes: the envelope, the cookie jar the sessions will use,
 * and one health route that proves the wiring. Routes land per feature, in the order the work
 * was sequenced — catalogue, cart, checkout, orders, supplier, admin.
 */
export async function buildApp(env: Env): Promise<FastifyInstance> {
  const app = Fastify({
    logger: env.NODE_ENV !== "test",
    // The web apps send a CSRF header and a session cookie; both are read on every write.
    bodyLimit: 1024 * 1024,
  });

  await app.register(cookie);
  // The body stays a string so the strict input guard can refuse a duplicate key or an oversized
  // payload before anything parses it into an object that silently lost one of the duplicates.
  app.addContentTypeParser("application/json", { parseAs: "string" }, (_request, body, done) => {
    done(null, body);
  });

  const prisma = db(env.DATABASE_URL);
  registerAuthRoutes(app, prisma, env);
  registerSupplierRoutes(app, prisma, env);
  registerCatalogRoutes(app, prisma, env);
  registerProductRoutes(app, prisma, env);
  registerOrderRoutes(app, prisma, env);

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof ApiError) {
      return reply
        .code(httpStatusForCode[error.code])
        .send(failure(error.code, error.message));
    }
    if (error.validation) {
      return reply.code(422).send(failure("VALIDATION_ERROR", error.message));
    }
    request.log.error({ err: error }, "unhandled request error");
    return reply.code(500).send(failure("INTERNAL", "Something went wrong."));
  });

  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(failure("NOT_FOUND", "Not found.")),
  );

  app.get("/api/v1/health", async () => ok({ ok: true, version: 1 }, ""));

  return app;
}
