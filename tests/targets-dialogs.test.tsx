// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { AppModal } from "@shop/core/ui";

/**
 * HIT-1, UX-1 and A11Y-1: a target you can hit, a destructive action that says so, and a
 * dialog that gives focus back.
 *
 * 1. Every interactive element clears 24px, and the phone controls clear 44px.
 * 2. The reset dialog offers a cancel that holds focus, and its destructive button is not
 *    the ordinary primary style.
 * 3. Closing a dialog puts focus back on the control that opened it, so Escape does not
 *    leave the caret on the body.
 */

const root = resolve(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(cleanup);

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>open editor</button>
      {open && (
        <AppModal title="Reset demo data" close={() => setOpen(false)}>
          <div className="dialog-actions">
            <button className="secondary" data-autofocus onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="danger" onClick={() => setOpen(false)}>
              Reset all three apps
            </button>
          </div>
        </AppModal>
      )}
    </>
  );
}

describe("A11Y-1 dialog focus", () => {
  it("A11Y-1 puts focus on the marked control, not the close button", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "open editor" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
  });

  it("A11Y-1 returns focus to the trigger when Escape closes the dialog", () => {
    render(<Harness />);
    const trigger = screen.getByRole("button", { name: "open editor" });
    // A real click focuses the control before it opens the dialog.
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = document.querySelector("dialog")!;
    fireEvent(dialog, new Event("cancel"));
    expect(document.querySelector("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

describe("UX-1 destructive dialog", () => {
  it("UX-1 the reset dialog offers a cancel and a danger action, not a primary one", () => {
    const source = read("apps/admin-web/src/features/settings/presentation/views/SettingsView.tsx");
    const block = source.slice(source.indexOf('{reset && ('), source.indexOf("</Dialog>"));
    expect(block).toContain('className="secondary"');
    expect(block).toContain("data-autofocus");
    expect(block).toContain('className="danger"');
    expect(block).not.toContain('className="primary"');
    expect(block.indexOf('className="secondary"')).toBeLessThan(block.indexOf('className="danger"'));
  });
});

describe("HIT-1 target sizes", () => {
  it("HIT-1 every interactive element has a 24px floor and the phone controls 44px", () => {
    const css = read("packages/core/src/theme/base.css");
    const floor = css.slice(css.indexOf("/* Hit areas."), css.indexOf("@media (max-width: 768px)", css.indexOf("/* Hit areas.")));
    expect(floor).toContain("min-block-size: var(--space-5)");
    for (const sel of ["a,", "button,", '[role="button"],', "summary,"]) {
      expect(floor).toContain(sel);
    }
    const iconOnly = css.slice(css.indexOf("/* The width floor"), css.indexOf("@media (max-width: 768px)"));
    expect(iconOnly).toContain("min-inline-size: var(--space-5)");
    expect(iconOnly).toContain(".icon");
    expect(iconOnly).toContain("button[aria-label]");
    const touch = css.slice(css.indexOf("@media (max-width: 768px)", css.indexOf("/* Hit areas.")));
    const block = touch.slice(0, touch.indexOf("}"));
    expect(block).toContain("min-inline-size: 44px");
    expect(block).toContain("min-block-size: 44px");
    for (const sel of [".pagination-pages button", ".dots button", ".stepper button"]) {
      expect(block).toContain(sel);
    }
    // The controls themselves take their 44px on a phone from primitives.css,
    // where their height lives; this guard follows them there.
    const controls = read("packages/core/src/theme/primitives.css");
    const phone = controls.slice(controls.indexOf("@media (max-width: 768px)"));
    for (const sel of [".primary", ".secondary", ".danger", ".icon", ".select__trigger"]) {
      expect(phone).toContain(sel);
    }
    expect(phone).toContain("var(--control-h-lg)");
  });
});
