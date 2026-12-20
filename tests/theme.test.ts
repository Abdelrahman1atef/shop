import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { accents } from "@shop/shared/domain/content";

function luminance(hex: string) {
  const rgb = hex.slice(1).match(hex.length === 4 ? /./g : /../g)!;
  const [r, g, b] = rgb.map((channel) => {
    const v =
      Number.parseInt(channel.length === 1 ? channel.repeat(2) : channel, 16) /
      255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

it("keeps key surface, status and button text at 4.5:1 contrast in both themes and all three accents", () => {
  const style = document.createElement("style");
  style.textContent = readFileSync("packages/core/src/theme/tokens.css", "utf8");
  document.head.append(style);
  const root = document.documentElement;
  try {
    for (const mode of ["light", "dark"]) {
      root.dataset.theme = mode;
      for (const accent of accents) {
        root.dataset.accent = accent;
        const css = getComputedStyle(root);
        function resolve(token: string) {
          const value = css.getPropertyValue("--" + token).trim();
          if (value.startsWith("var("))
            return css.getPropertyValue(value.slice(4, -1)).trim();
          return value;
        }
        for (const [text, background] of [
          ["ink", "canvas"],
          ["ink", "surface"],
          ["muted", "surface"],
          ["muted", "soft"],
          ["red", "danger-bg"],
          ["green", "success-bg"],
          ["amber", "warning-bg"],
          ["on-action", "action"],
          ["on-action", "action-hover"],
          ["accent-text", "canvas"],
          ["accent-text", "surface"],
          ["on-inverse", "inverse"],
          ["inverse-muted", "inverse"],
          ["hero-text", "hero"],
          ["hero-text", "hero-lilac"],
          ["hero-text", "hero-mint"],
        ]) {
          const [a, b] = [text, background].map((token) => {
            const color = resolve(token);
            expect(color).toMatch(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);
            return luminance(color);
          });
          expect(
            (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
            [mode, accent, text, background].join(" "),
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  } finally {
    style.remove();
    delete root.dataset.theme;
    delete root.dataset.accent;
  }
});
