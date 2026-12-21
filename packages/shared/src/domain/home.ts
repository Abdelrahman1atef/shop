import { z } from "zod";

/**
 * The storefront home page, as the admin composes it.
 *
 * Every row the storefront can show is a section here: its order in `sections` is the order on
 * the page, `visible` decides whether it renders at all, `title` replaces the built-in heading
 * (an empty title keeps the translated default), and `limit` is how many items the row shows.
 * `categories` and `products` are the content pickers: an empty list means "whatever the store
 * would have picked", a filled one is exactly what the row shows, in that order.
 */
export const homeSectionIds = [
  "hero",
  "categories",
  "recentlyViewed",
  "buyAgain",
  "followedSellers",
  "bestSellers",
] as const;
export type HomeSectionId = (typeof homeSectionIds)[number];

/** A section heading a person reads; empty means the app's own translated heading. */
const heading = z.string().trim().max(60);
/** A category or product id the admin picked for a row. Checked against the shop by the command. */
const picked = z.string().trim().min(1).max(80);

export const homeSectionSchema = z.object({
  id: z.enum(homeSectionIds),
  visible: z.boolean(),
  title: z.object({ en: heading, ar: heading }),
  limit: z.int().min(1).max(24),
  /** Which categories the category strip shows, in order. Empty shows every listed category. */
  categories: z.array(picked).max(24).default([]),
  /** Which products the best-sellers row shows, in order. Empty keeps the sales ranking. */
  products: z.array(picked).max(24).default([]),
  /** Guards two admins saving the same section from overwriting each other. */
  version: z.int().nonnegative(),
});
export type HomeSection = z.infer<typeof homeSectionSchema>;

export const homeSchema = z
  .object({
    sections: z.array(homeSectionSchema).min(1).max(homeSectionIds.length),
  })
  .refine(
    (home) =>
      new Set(home.sections.map((section) => section.id)).size ===
        home.sections.length &&
      homeSectionIds.every((id) => home.sections.some((s) => s.id === id)),
  );
export type Home = z.infer<typeof homeSchema>;

function section(
  id: HomeSectionId,
  limit: number,
): HomeSection {
  return {
    id,
    visible: true,
    title: { en: "", ar: "" },
    limit,
    categories: [],
    products: [],
    version: 1,
  };
}

/** The home page the store ships with: every row, in the order the storefront has always used. */
export function defaultHome(): Home {
  return {
    sections: [
      section("hero", 3),
      // Every listed category shows by default; the admin lowers it to curate the strip.
      section("categories", 24),
      section("recentlyViewed", 8),
      section("buyAgain", 8),
      section("followedSellers", 8),
      section("bestSellers", 8),
    ],
  };
}

/** The heading to render: the admin's words when they wrote any, the app's own copy otherwise. */
export function sectionHeading(
  section: HomeSection,
  language: "en" | "ar",
  fallback: string,
) {
  return section.title[language].trim() || fallback;
}

/** The section the storefront reads for a row, or the shipped default when one is missing. */
export function homeSection(home: Home, id: HomeSectionId): HomeSection {
  return (
    home.sections.find((candidate) => candidate.id === id) ??
    defaultHome().sections.find((candidate) => candidate.id === id)!
  );
}

/**
 * The order a row shows its picks in. A pick that no longer exists is dropped rather than
 * rendered as a hole, and an empty pick list falls back to the store's own order.
 */
export function pickedInOrder<T extends { id: string }>(
  picked: string[],
  rows: T[],
): T[] {
  if (!picked.length) return rows;
  const byId = new Map(rows.map((row) => [row.id, row]));
  return picked.flatMap((id) => {
    const row = byId.get(id);
    return row ? [row] : [];
  });
}
