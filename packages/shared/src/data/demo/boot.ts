import { installDemoSeed } from "./install";

/**
 * Imported for its side effect by the shop store, so the generated marketplace is in place
 * before the app reads its demo data. Safe to import anywhere: it does nothing when a store of
 * its own is already there, and nothing at all in tests.
 */
void installDemoSeed();
