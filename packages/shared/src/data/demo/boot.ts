import { store } from "../shop_storage";
import { installDemoSeed } from "./install";

/** Below this many products the store is holding the small hand-written sample, not the demo. */
const SAMPLE_SIZE = 200;

/**
 * Imported for its side effect by the shop store: puts the generated marketplace where the app
 * reads its demo data, and puts it back when the demo is reset to the sample.
 *
 * Nothing here generates the dataset unless it is actually missing: the installer checks its
 * marker first, so the import costs a localStorage read and no generation. The store still reads
 * the stored snapshot itself, which is where a normal boot spends its time.
 */
void installDemoSeed();

let installing = false;
store.subscribe(() => {
  if (installing) return;
  if (store.snapshot().products.length >= SAMPLE_SIZE) return;
  // "Reset demo data" writes the small sample; the demo store's own reset restores the dataset.
  installing = true;
  void installDemoSeed({ force: true }).finally(() => {
    installing = false;
  });
});
