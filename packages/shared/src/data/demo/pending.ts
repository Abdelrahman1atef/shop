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
