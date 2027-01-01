import { store } from "../shop_storage";
import { demoDatasetMarker } from "./marker";
import { setDemoInstalling, setDemoInstallSettled } from "./pending";
import { catalogSource, fetchCatalogue } from "../../state/catalog";

/** Below this many products the store is holding the small hand-written sample, not the demo. */
const SAMPLE_SIZE = 200;

/**
 * The generated marketplace, fetched only when it is actually needed.
 *
 * The generator is the largest thing in the demo build, and a browser that already holds the
 * dataset never uses it. It is a separate chunk, and the marker is checked before that chunk is
 * asked for, so a repeat visit does not download a generator it will not run.
 */
type Installer = typeof import("./install");

let installing: Promise<Installer> | null = null;

function installer() {
  installing ??= import("./install");
  return installing;
}

function marked(): boolean {
  try {
    return localStorage.getItem(demoDatasetMarker) !== null;
  } catch {
    // A browser that blocks localStorage cannot remember the install, so the dataset itself is
    // the evidence; the installer checks that once it is loaded.
    return false;
  }
}

/**
 * The API's catalogue, or nothing when it cannot be read.
 *
 * In API mode the store's own product list is the API's, so the boot asks for it before the
 * payload is written: the demo products are a development fixture and must never reach storage
 * in a store that sells real listings.
 */
async function catalogue() {
  if (catalogSource() !== "api") return undefined;
  const fetched = await fetchCatalogue();
  return fetched ?? null;
}

/**
 * Puts the catalogue where the app reads it: the generated scaffold, and - when the storefront
 * reads the API - the API's products and categories in the two fields the catalogue lives in.
 */
function install(force = false) {
  setDemoInstalling(true);
  return catalogue()
    .then(async (fetched) => {
      if (fetched === null) {
        // No catalogue is not a store with samples in it: the gate says the store could not be
        // opened and offers the retry, which is the honest state when the API is down.
        store.fail("The catalogue could not be loaded.");
        return;
      }
      const { installDemoSeed } = await installer();
      await installDemoSeed({
        ...(force ? { force: true } : {}),
        ...(fetched ? { catalogue: fetched } : {}),
      });
    })
    .catch(() => undefined)
    .finally(() => {
      setDemoInstalling(false);
      // Marked before the wake-up, so every screen that renders on the refresh already sees a
      // settled store: a flag set after the emit would not reach them until the next change.
      setDemoInstallSettled(true);
      // The store was held in its loading state while the install ran; this is the wake-up.
      store.refresh();
    });
}

/** The suite brings its own fixtures, so nothing is generated or held back there. */
const test = import.meta.env.MODE === "test";

if (test || marked()) setDemoInstallSettled(true);
if (!test && !marked()) void install();
// A browser that already holds a snapshot keeps it, so the catalogue it carries is replaced
// rather than rewritten: the same rule, applied to a store that predates the API.
if (!test && marked() && catalogSource() === "api") {
  void catalogue().then((fetched) => {
    if (!fetched) return store.fail("The catalogue could not be loaded.");
    try {
      store.send(
        {
          type: "catalogue",
          products: fetched.products,
          categories: fetched.categories,
          suppliers: fetched.suppliers,
        },
        store.snapshot(),
      );
    } catch {
      /* the store was not ready to write; the next boot replaces it */
    }
  });
}
store.onRetry(() => void install(true));

let busy = false;
store.subscribe(() => {
  if (test || busy) return;
  // Installed already: the snapshot may still hold the sample for a moment while the install
  // lands, and reinstalling on that would run the whole install a second time on a cold start.
  if (marked()) return;
  if (store.snapshot().products.length >= SAMPLE_SIZE) return;
  // "Reset demo data" writes the small sample; the demo store's own reset restores the dataset.
  busy = true;
  void install(true).finally(() => {
    busy = false;
  });
});
