import { describe, expect, it } from "vitest";
import { createCoreConfig } from "../src/config/core_config";
import { createHttpClient } from "../src/http/client";
import { createStubTransport } from "../src/http/transport";
import type { Schema } from "../src/http/schema";

/**
 * The package carries no validator dependency, so the claim that a project's
 * zod schemas drop in unchanged has to be proven, not asserted. zod is optional
 * here: if it is not installed (an extracted copy of the package), the test
 * skips instead of failing.
 */
type ZodLike = {
  object(shape: Record<string, unknown>): unknown;
  string(): unknown;
  number(): unknown;
};

const zod = (await import("zod").catch(() => undefined)) as { z?: ZodLike } | undefined;

describe.skipIf(!zod?.z)("zod interop", () => {
  const z = zod?.z as ZodLike;

  function client(body: unknown) {
    return createHttpClient({
      config: createCoreConfig({ api: { baseUrl: "https://api.test" } }),
      transport: createStubTransport(() => ({ status: 200, headers: {}, text: JSON.stringify(body) })),
    });
  }

  it("accepts a zod schema where a schema is expected", async () => {
    const schema = z.object({ id: z.string(), stock: z.number() }) as unknown as Schema<{ id: string; stock: number }>;
    const result = await client({ id: "p1", stock: 3 }).get("products/p1", schema);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.data).toEqual({ id: "p1", stock: 3 });
  });

  it("reports zod's issues as field paths, in the package's own failure shape", async () => {
    const schema = z.object({ id: z.string() }) as unknown as Schema<{ id: string }>;
    const result = await client({ id: 5 }).get("products/p1", schema);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("schema");
      expect(result.error.issues?.[0]?.path).toBe("id");
    }
  });
});
