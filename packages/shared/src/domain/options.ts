import { categories } from "./shop";
import type { Product, Shop, OptionGroup, Category } from "./shop";

export type Selection = Record<string, string>;
function group(
  name: string,
  values: string[],
  initial = values[0],
): OptionGroup {
  return { name, values, initial };
}

export const templates: Record<Category, OptionGroup[]> = {
  Restorative: [
    group("Shade", ["A1", "A2", "A3", "A3.5", "A4", "B1", "B2", "D3"], "A2"),
    group("Delivery format", ["4 g syringe", "20 × 0.2 g capsules"]),
  ],
  Disposables: [
    group("Glove size", ["XS", "S", "M", "L", "XL"], "M"),
    group("Fastening", ["Ear loops", "Tie-on"]),
    group("Color", ["Blue", "Pink", "White"]),
  ],
  Endodontics: [
    group("File length", ["21 mm", "25 mm", "31 mm"], "25 mm"),
    group("Tip size / taper", ["Assorted", "20 / .04", "25 / .06", "30 / .04"]),
  ],
  Handpieces: [
    group("Head size", ["Standard", "Miniature"]),
    group("Connection", ["Midwest 4-hole", "Borden 2-hole"]),
  ],
  Orthodontics: [group("Bracket style", ["Metal", "Ceramic"])],
  Impression: [group("Setting time", ["Normal set", "Fast set"])],
  Instruments: [
    group("Mirror size", ["No. 4", "No. 5"]),
    group("Arch", ["Upper", "Lower"]),
  ],
  Equipment: [
    group("Body color", ["White", "Blue"]),
    group("Handpiece", ["Standard", "With LED"]),
  ],
};

// Existing listings infer a template until an editor explicitly saves their options.
export function optionsFor(
  p: Pick<Product, "name" | "category" | "optionGroups">,
): OptionGroup[] {
  if (p.optionGroups) return p.optionGroups;
  const name = p.name.toLowerCase();
  const template = categories.find((id) => id === p.category);
  if (!template) return [];
  const groups = templates[template];
  switch (p.category) {
    case "Restorative":
      if (
        !/bond|adhesive|لاصق/.test(name) &&
        /composite|filtek|كومبوزيت/.test(name)
      )
        return groups;
      break;
    case "Disposables":
      if (/glove|قفاز/.test(name)) return groups.slice(0, 1);
      if (/mask|كمام/.test(name)) return groups.slice(1);
      break;
    case "Endodontics":
      if (/files?|مبارد/.test(name))
        return /\d+\s*mm/.test(name) ? groups.slice(1) : groups;
      break;
    case "Handpieces":
      if (/high[ -]?speed|turbine|عالية السرعة/.test(name)) return groups;
      break;
    case "Orthodontics":
      if (/model|نموذج/.test(name)) return groups;
      break;
    case "Impression":
      if (/putty|silicone|معجون/.test(name)) return groups;
      break;
    case "Instruments":
      if (/mirror|مرآة/.test(name)) return groups.slice(0, 1);
      if (/forceps|كلابات/.test(name)) return groups.slice(1);
      break;
    case "Equipment":
      if (/light|مصباح|ضوئي/.test(name)) return groups.slice(0, 1);
      if (/scaler|جير/.test(name)) return groups.slice(1);
  }
  return [];
}
export function defaults(p: Product): Selection {
  return Object.fromEntries(optionsFor(p).map((g) => [g.name, g.initial]));
}
export function validOptions(p: Product, options: Selection) {
  const groups = optionsFor(p);
  return (
    groups.length === Object.keys(options).length &&
    groups.every((g) => g.values.includes(options[g.name]))
  );
}
export function lineKey(
  id: string,
  options?: Selection,
  packSize?: number,
  offerId?: string,
) {
  // The offer is part of the key: the same product from two suppliers is two cart lines.
  return JSON.stringify([
    id,
    offerId ?? "",
    packSize ?? 1,
    Object.entries(options ?? {}).sort(([a], [b]) => a.localeCompare(b)),
  ]);
}
export function cartCount(cart: Shop["cart"], id: string) {
  return cart.reduce(
    (sum, item) =>
      item.id === id ? sum + item.quantity * (item.packSize ?? 1) : sum,
    0,
  );
}
export function configuredName(name: string, options: Selection) {
  return options.Shade ? name.replace(/\s+A2$/, "") : name;
}
