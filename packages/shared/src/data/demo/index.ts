/**
 * The demo marketplace entry point. Everything the apps need to read or install the generated
 * dataset comes from here, so the rest of the store never depends on the generator's internals.
 */
export {
  demoCatalogue,
  demoCapacity,
  demoShop,
  DEMO_PRODUCTS,
  DEMO_SEED,
  DEMO_SELLERS,
  DEMO_TODAY,
  type DemoOptions,
} from "./generate";
export { demoShopJson, demoStats, installDemoSeed, type DemoStats, type InstallResult } from "./install";
export { demoSellers, demoSellerId, coreSupplierCount } from "./suppliers";
export { demoDatasetMarker } from "./marker";
