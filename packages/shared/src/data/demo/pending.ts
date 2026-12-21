/**
 * Whether the generated demo dataset is being installed right now.
 *
 * A first visit has no dataset yet: the installer generates one and writes it, and until that
 * lands the store would paint the small hand-written sample and then replace it with the full
 * catalogue. That replacement is a layout shift the size of the grid, so the store stays
 * loading while the install is in flight instead of showing something it is about to throw away.
 */
let installing = false;

export function demoInstalling(): boolean {
  return installing;
}

export function setDemoInstalling(value: boolean): void {
  installing = value;
}

/**
 * Whether the demo install has finished and its result has been read into the store.
 *
 * A screen that compares the cart against the one it arrived with needs this: until the install
 * lands, the cart is still being replaced, and every one of those replacements looks like the
 * person changing it. This is a fact the installer reports, not a guess about elapsed time.
 */
let settled = false;

export function demoInstallSettled(): boolean {
  return settled;
}

export function setDemoInstallSettled(value: boolean): void {
  settled = value;
}
