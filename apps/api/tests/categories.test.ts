// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import { disconnect, db } from "../src/db";
import { resetLimits } from "../src/http/rate_limit";
import { readEnv } from "../src/env";

/**
 * F2.1: the categories the navigation and the tiles are built from.
 *
 * The six categories the plan names: success, failure, permission, repeat, conflict and missing
 * data. The rules proven here are the ones a cache depends on — a listed tree, a hidden row that
 * only an admin sees, and an ETag that changes exactly when a row does.
 */
const env = readEnv({ ...process.env, NODE_ENV: "test", DATABASE_URL: process.env.DATABASE_URL });
const prisma = db(env.DATABASE_URL);
let app: FastifyInstance;

const stamp = Date.now();
const parentId = `test-parent-${stamp}`;
const childId = `test-child-${stamp}`;
const hiddenId = `test-hidden-${stamp}`;

async function get(url: string, headers: Record<string, string> = {}) {
  return app.inject({ method: "GET", url, headers });
}

async function adminCookie() {
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: JSON.stringify({
      email: "admin@kelancare.example",
      password: "Admin#2026",
      app: "admin",
    }),
    headers: { "content-type": "application/json" },
  });
  expect(response.statusCode).toBe(200);
  return response.cookies.map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
}

beforeAll(async () => {
  app = await buildApp(env);
  await app.ready();
  resetLimits();
  await prisma.category.create({
    data: {
      id: parentId,
      nameEn: "Test Parent",
      nameAr: "أب للاختبار",
      template: "Test Parent",
      listed: true,
      sortOrder: 900,
    },
  });
  await prisma.category.create({
    data: {
      id: childId,
      parentId,
      nameEn: "Test Child",
      nameAr: "ابن للاختبار",
      template: "Test Child",
      listed: true,
      sortOrder: 901,
    },
  });
  await prisma.category.create({
    data: {
      id: hiddenId,
      nameEn: "Hidden Row",
      nameAr: "صف مخفي",
      template: "Hidden Row",
      listed: false,
      sortOrder: 902,
    },
  });
});

afterAll(async () => {
  await prisma.category.deleteMany({ where: { id: { in: [childId, parentId, hiddenId] } } });
  await app.close();
  await disconnect();
});

describe("categories", () => {
  it("returns parents with their children, in the language asked for", async () => {
    const english = await get("/api/v1/categories?lang=en");
    expect(english.statusCode).toBe(200);
    const parent = english.json().data.items.find((item: { id: string }) => item.id === parentId);
    expect(parent.name).toBe("Test Parent");
    expect(parent.nameEn).toBe("Test Parent");
    expect(parent.nameAr).toBe("أب للاختبار");
    expect(parent.children.map((child: { id: string }) => child.id)).toContain(childId);

    const arabic = await get("/api/v1/categories?lang=ar");
    const parentAr = arabic.json().data.items.find((item: { id: string }) => item.id === parentId);
    expect(parentAr.name).toBe("أب للاختبار");
  });

  it("answers an empty list for a parent that does not exist, not a 500", async () => {
    const response = await get("/api/v1/categories?parentId=no-such-parent");
    expect(response.statusCode).toBe(200);
    expect(response.json().data.items).toEqual([]);
  });

  it("keeps a hidden category out of the public read and shows it to an admin", async () => {
    const publicRead = await get("/api/v1/categories?lang=en");
    const ids = publicRead.json().data.items.map((item: { id: string }) => item.id);
    expect(ids).not.toContain(hiddenId);

    const cookie = await adminCookie();
    const adminRead = await get("/api/v1/admin/categories?lang=en", { cookie });
    expect(adminRead.statusCode).toBe(200);
    const adminIds = adminRead.json().data.items.map((item: { id: string }) => item.id);
    expect(adminIds).toContain(hiddenId);
  });

  it("refuses the admin read without an admin session", async () => {
    const response = await get("/api/v1/admin/categories");
    expect(response.statusCode).toBe(401);
  });

  it("returns the same ETag twice, and answers 304 when it is echoed back", async () => {
    const first = await get("/api/v1/categories?lang=en");
    const second = await get("/api/v1/categories?lang=en");
    const tag = first.headers.etag;
    expect(typeof tag).toBe("string");
    expect(second.headers.etag).toBe(tag);

    const revalidated = await get("/api/v1/categories?lang=en", { "if-none-match": tag as string });
    expect(revalidated.statusCode).toBe(304);
    expect(revalidated.body).toBe("");
  });

  it("moves the ETag and returns the new body when a category changes", async () => {
    const before = await get("/api/v1/categories?lang=en");
    const tag = before.headers.etag as string;

    await prisma.category.update({
      where: { id: childId },
      data: { nameEn: "Test Child Renamed", version: { increment: 1 } },
    });

    const after = await get("/api/v1/categories?lang=en", { "if-none-match": tag });
    expect(after.statusCode).toBe(200);
    expect(after.headers.etag).not.toBe(tag);
    const parent = after.json().data.items.find((item: { id: string }) => item.id === parentId);
    expect(parent.children[0].name).toBe("Test Child Renamed");
  });

  it("sends no image for a category that has none, so the client shows its placeholder", async () => {
    const response = await get("/api/v1/categories?lang=en");
    const parent = response.json().data.items.find((item: { id: string }) => item.id === parentId);
    expect(parent.imageKey).toBeNull();
  });
});
