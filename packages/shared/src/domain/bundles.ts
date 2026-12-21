import { z } from "zod";
import { offerStatuses, type Offer } from "./offers";
import { supplierId } from "./suppliers";
import { photoSetSchema } from "@shop/core/validation/image";

/**
 * A bundle is its own sellable unit: several different products sold together, priced once,
 * owned by one supplier. It is not a pack — a pack is more of one product; a bundle is a set of
 * offers, each with a quantity.
 */
const label = z.string().trim().min(1).max(100);
const price = z.int().min(1).max(99999999);

export const bundleComponentSchema = z.object({
  offerId: label,
  quantity: z.int().min(1).max(999),
});
export type BundleComponent = z.infer<typeof bundleComponentSchema>;

export const bundleSchema = z.object({
  id: label,
  version: z.int().nonnegative(),
  name: label,
  ar: label.optional(),
  supplier: supplierId,
  price,
  original: price.optional(),
  image: z.union([z.int().min(0).max(11), z.string()]),
  photos: photoSetSchema.optional(),
  status: z.enum(offerStatuses),
  /** At least one component, and never a bundle: a component names an offer, not a bundle. */
  components: z.array(bundleComponentSchema).min(1).max(20),
  /**
   * The academic year a student collection belongs to, 1 to 6. A kit sold to a student carries
   * it so a first-year and a fourth-year kit never look interchangeable.
   */
  year: z.int().min(1).max(6).optional(),
});
export type Bundle = z.infer<typeof bundleSchema>;

export type BundleIndex = {
  bundles: Bundle[];
  /** The component offers, with the status that decides whether they can be sold at all. */
  offers: {
    id: string;
    productId: string;
    supplier: string;
    stock: number;
    status: Offer["status"];
  }[];
};

/**
 * How many bundles can be sold: the components' own stock, divided by what each bundle takes.
 * A component whose offer is not published supplies nothing, so a rejected or pending listing
 * cannot be sold on inside a bundle.
 */
export function bundleStock(bundle: Bundle, index: BundleIndex): number {
  if (!bundle.components.length) return 0;
  return Math.min(
    ...bundle.components.map((component) => {
      const offer = index.offers.find((candidate) => candidate.id === component.offerId);
      if (!offer || offer.status !== "Published") return 0;
      return Math.floor(offer.stock / component.quantity);
    }),
  );
}

/** A bundle can only sell while every component is published and in stock. */
export function bundleAvailable(bundle: Bundle, index: BundleIndex): boolean {
  return bundle.status === "Published" && bundleStock(bundle, index) > 0;
}

export function bundleById(
  bundles: Bundle[],
  id: string,
): Bundle | undefined {
  return bundles.find((bundle) => bundle.id === id);
}

/**
 * Why a bundle is invalid against the catalogue, if it is. Kept as a plain list so the editor
 * and the schema can say the same thing.
 */
export function bundleProblems(bundle: Bundle, index: BundleIndex): string[] {
  const problems: string[] = [];
  if (!bundle.components.length) problems.push("A bundle needs at least one component.");
  if (bundle.components.some((component) => component.quantity < 1))
    problems.push("Every component needs a quantity.");
  if (bundle.components.some((component) => component.offerId === bundle.id))
    problems.push("A bundle cannot contain a bundle.");
  // One row per offer: a set that wants two of something says so with a quantity, so the same
  // offer listed twice is a duplicate row rather than a second line.
  const offers = bundle.components.map((component) => component.offerId);
  if (new Set(offers).size !== offers.length)
    problems.push("An offer appears twice in this bundle.");
  for (const component of bundle.components) {
    const offer = index.offers.find((candidate) => candidate.id === component.offerId);
    if (!offer) {
      problems.push(`Component ${component.offerId} is not an offer.`);
      continue;
    }
    if (offer.supplier !== bundle.supplier)
      problems.push(
        `Component ${component.offerId} belongs to another supplier.`,
      );
  }
  return problems;
}

/**
 * The copy key for a problem, so a screen or a toast can say it in the reader's language. A
 * component problem names an offer id, which is data rather than copy, so those share one line
 * that points at the offers instead.
 */
export function bundleProblemKey(problem: string): string {
  if (problem.startsWith("Component ")) return "Check the offers in this bundle.";
  return problem;
}
