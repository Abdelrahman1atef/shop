#!/usr/bin/env node
/**
 * Prints (and optionally writes) the generated demo marketplace, without a browser.
 *
 *   node scripts/seed-demo.mjs                       # counts, timings and size
 *   node scripts/seed-demo.mjs --products 2000       # a smaller store
 *   node scripts/seed-demo.mjs --out /tmp/shop.json  # the full snapshot
 *   node scripts/seed-demo.mjs --seed 7              # a different but still deterministic store
 *
 * The generator is TypeScript inside the shared package, so this loads it through Vite's module
 * loader: no build step and no second copy of the data.
 */
import { writeFileSync } from "node:fs";
import { createServer } from "vite";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const options = {};
const products = flag("products", undefined);
const seed = flag("seed", undefined);
if (products) options.products = Number(products);
if (seed) options.seed = Number(seed);

const server = await createServer({
  configFile: false,
  root: process.cwd(),
  logLevel: "error",
  appType: "custom",
  server: { middlewareMode: true },
});

try {
  const { demoShop, demoShopJson, demoStats } = await server.ssrLoadModule(
    "/packages/shared/src/data/demo/index.ts",
  );
  const { shopSchema } = await server.ssrLoadModule("/packages/shared/src/domain/shop.ts");
  const { migrate } = await server.ssrLoadModule(
    "/packages/shared/src/data/migration/migrate.ts",
  );

  const first = performance.now();
  demoShop(options);
  const cold = performance.now() - first;

  const timed = performance.now();
  const stats = demoStats(options);
  const total = performance.now() - timed;

  const json = demoShopJson(options);
  console.log(`seed ${options.seed ?? "default"} · ${stats.products} products · ${stats.offers} offers`);
  console.log(`generate ${cold.toFixed(0)} ms · generate + measure ${total.toFixed(0)} ms`);
  console.log(`snapshot ${stats.characters.toLocaleString("en-US")} chars (${stats.kilobytes} KB)`);
  console.log("");
  console.log("products per category");
  for (const [name, count] of Object.entries(stats.categories)) console.log(`  ${name.padEnd(14)} ${count}`);
  console.log("");
  console.log(`suppliers ${stats.suppliers} · offers per supplier (lead / total)`);
  for (const id of Object.keys(stats.offersBySupplier)) {
    console.log(`  ${id.padEnd(28)} ${String(stats.leadBySupplier[id]).padStart(5)} / ${stats.offersBySupplier[id]}`);
  }
  console.log("");
  console.log(`published ${stats.published} · out of stock ${stats.outOfStock} · on offer ${stats.onOffer}`);
  console.log(`with pack ${stats.withPack} · multi-supplier ${stats.multiSupplier}`);
  console.log(`orders ${stats.orders} · shipments ${stats.shipments}`);

  const loadStarted = performance.now();
  const parsed = JSON.parse(json);
  const validated = shopSchema.parse(parsed);
  migrate(validated);
  console.log(`\nload ${(performance.now() - loadStarted).toFixed(0)} ms (parse + validate + migrate)`);

  const out = flag("out", undefined);
  if (out) {
    writeFileSync(out, json);
    console.log(`\nwrote ${out}`);
  }
} finally {
  await server.close();
}
