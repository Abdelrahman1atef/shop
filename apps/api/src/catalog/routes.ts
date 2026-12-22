import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import type { PrismaClient } from "@prisma/client";
import type { CategoryChildren, CategoryList, CategoryNode } from "@shop/contract/catalog";
import { errors, ok } from "../http/envelope.js";
import { requireSession } from "../auth/routes.js";
import type { Env } from "../env.js";

/**
 * F2.1: the catalogue's categories, for the navigation and the category tiles.
 *
 * Two reads, one shape: the public read shows only listed categories, the admin read shows all of
 * them. Both carry an ETag built from the rows themselves, so a client that asks again with
 * `If-None-Match` gets a 304 and no body, and a category that changed gets a new tag and the new
 * body rather than a cached one.
 *
 * The language is resolved on the server: `name` is the name in the language asked for, and both
 * names travel so a client can switch without refetching.
 */

type Row = {
  id: string;
  parentId: string | null;
  nameEn: string;
  nameAr: string;
  imageKey: string | null;
  listed: boolean;
  version: number;
  sortOrder: number;
};

const languageOf = (value: unknown): "ar" | "en" => (value === "en" ? "en" : "ar");

function node(row: Row, language: "ar" | "en"): CategoryNode {
  return {
    id: row.id,
    parentId: row.parentId,
    name: language === "en" ? row.nameEn : row.nameAr,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    imageKey: row.imageKey,
    listed: row.listed,
    version: row.version,
    sortOrder: row.sortOrder,
  };
}

/** The tag is the rows themselves: same rows, same tag; any change to a row, a new tag. */
function tagFor(scope: string, language: string, rows: Row[]): string {
  const basis = rows
    .map((row) => `${row.id}:${row.version}:${row.listed ? 1 : 0}:${row.parentId ?? ""}`)
    .sort()
    .join("|");
  const digest = createHash("sha1").update(`${scope}|${language}|${basis}`).digest("hex");
  return `W/"categories-${digest.slice(0, 20)}"`;
}

function notModified(ifNoneMatch: string | string[] | undefined, tag: string): boolean {
  const header = Array.isArray(ifNoneMatch) ? ifNoneMatch[0] : ifNoneMatch;
  if (!header) return false;
  return header.split(",").some((value) => value.trim() === tag || value.trim() === "*");
}

export function registerCatalogRoutes(app: FastifyInstance, prisma: PrismaClient, env: Env): void {
  const production = env.NODE_ENV === "production";

  async function read(
    scope: "public" | "admin",
    language: "ar" | "en",
    parentId: string | null,
  ) {
    const where = {
      ...(scope === "public" ? { listed: true } : {}),
      ...(parentId ? { parentId } : {}),
    };
    const rows = (await prisma.category.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
    })) as unknown as Row[];
    return rows;
  }

  app.get("/api/v1/categories", async (request, reply) => {
    const query = request.query as { lang?: string; parentId?: string };
    const language = languageOf(query.lang);
    const parentId = query.parentId ?? null;

    if (parentId) {
      const rows = await read("public", language, parentId);
      const tag = tagFor("public-children", language, rows);
      reply.header("ETag", tag);
      reply.header("Cache-Control", "no-cache");
      if (notModified(request.headers["if-none-match"], tag)) return reply.code(304).send();
      const body: CategoryChildren = {
        language,
        parentId,
        items: rows.map((row) => node(row, language)),
      };
      return ok(body);
    }

    const rows = await read("public", language, null);
    const tag = tagFor("public", language, rows);
    reply.header("ETag", tag);
    reply.header("Cache-Control", "no-cache");
    if (notModified(request.headers["if-none-match"], tag)) return reply.code(304).send();

    // Children are read in one query and attached in memory: the tree is small and the
    // alternative is a query per parent.
    const childRows = (await prisma.category.findMany({
      where: { listed: true, parentId: { not: null } },
      orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
    })) as unknown as Row[];
    const byParent = new Map<string, Row[]>();
    for (const child of childRows) {
      if (!child.parentId) continue;
      const list = byParent.get(child.parentId) ?? [];
      list.push(child);
      byParent.set(child.parentId, list);
    }
    const body: CategoryList = {
      language,
      items: rows.map((row) => ({
        ...node(row, language),
        children: (byParent.get(row.id) ?? []).map((child) => node(child, language)),
      })),
    };
    return ok(body);
  });

  app.get("/api/v1/admin/categories", async (request, reply) => {
    const session = await requireSession(prisma, request, production, "admin");
    if (session.role !== "admin") {
      throw errors.forbidden("Only an admin can read the full category list.");
    }
    const query = request.query as { lang?: string };
    const language = languageOf(query.lang);

    const rows = await read("admin", language, null);
    const tag = tagFor("admin", language, rows);
    reply.header("ETag", tag);
    reply.header("Cache-Control", "no-cache");
    if (notModified(request.headers["if-none-match"], tag)) return reply.code(304).send();

    const childRows = (await prisma.category.findMany({
      where: { parentId: { not: null } },
      orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
    })) as unknown as Row[];
    const byParent = new Map<string, Row[]>();
    for (const child of childRows) {
      if (!child.parentId) continue;
      const list = byParent.get(child.parentId) ?? [];
      list.push(child);
      byParent.set(child.parentId, list);
    }
    const body: CategoryList = {
      language,
      items: rows.map((row) => ({
        ...node(row, language),
        children: (byParent.get(row.id) ?? []).map((child) => node(child, language)),
      })),
    };
    return ok(body);
  });
}
