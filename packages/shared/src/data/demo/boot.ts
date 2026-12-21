import { store } from "../shop_storage";
import { demoDatasetMarker } from "./marker";
import { setDemoInstalling, setDemoInstallSettled } from "./pending";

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

/** Puts the generated marketplace where the app reads its demo data. */
function install(force = false) {
  setDemoInstalling(true);
  return installer()
    .then(({ installDemoSeed }) => installDemoSeed(force ? { force: true } : {}))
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
