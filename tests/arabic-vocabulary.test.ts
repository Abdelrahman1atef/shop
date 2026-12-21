// @vitest-environment node
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ARABIC-VOCABULARY: one word per concept.
 *
 * Four things in this shop are easy to confuse in Arabic, and the copy had them confused:
 *
 * - a **pack** is more of one product at a pack price (offer.packSize from product.pack);
 * - a **kit** is one set from one supplier, bought in one step;
 * - a **bundle** is several offers sold together at one price;
 * - an **offer** is one supplier's terms on one product.
 *
 * The Arabic had one word for two of them (a kit and a bundle were both حقيبة, which also means
 * a bag or a suitcase), and a third word for a pack in one place (سعر الباقة) while every other
 * mention of a pack said عبوة. A reader cannot tell a bundle from a kit when both are الحقائب.
 *
 * So the words are fixed here, and this guard keeps them fixed: a word may belong to one concept
 * only, no concept may be rendered with a word that belongs to another, and the retired words may
 * not come back. The lists are explicit on purpose: a new word for one of these concepts has to
 * be added here deliberately, the same way the digit guard names its own expectations.
 */

const root = resolve(__dirname, "..");

/** The three Arabic bundles the apps register: core registers base plus the app's own. */
const BUNDLES = ["ar.base.json", "ar.customer.json", "ar.management.json"];

type Concept = "pack" | "kit" | "bundle" | "offer";

/**
 * The whole vocabulary for the four commerce concepts. Each entry is a stem: a token counts as
 * this concept's word when it contains the stem, so "بالباقات", "للباقة" and "باقة" all match
 * باقة without a second list of prepositions.
 */
const WORDS: Record<Concept, string[]> = {
  pack: ["عبوة", "عبوات"],
  kit: ["طقم", "أطقم"],
  bundle: ["باقة", "باقات"],
  offer: ["عرض", "عروض"],
};

/** Words this vocabulary retired, and why. They may not appear anywhere in the three bundles. */
const RETIRED: { word: string; why: string }[] = [
  {
    word: "حقيب",
    why: "حقيبة is a bag or a suitcase; a kit is طقم and a bundle is باقة",
  },
];

/** The English a key has to name before its Arabic is held to one of these concepts. */
const NAMES: [RegExp, Concept][] = [
  [/\bpack(s|age|ages)?\b/i, "pack"],
  [/\bkit(s)?\b/i, "kit"],
  [/\bbundle(s)?\b/i, "bundle"],
  [/\boffer(s)?\b/i, "offer"],
];

/**
 * Keys whose English under-names what the copy is actually about, so the guard would otherwise
 * skip them. A "set" in the bundle editor is the bundle itself.
 */
const ALSO: Record<string, Concept[]> = {
  "This removes the set. Products and their offers stay.": ["bundle", "offer"],
  "What is in the set": ["bundle"],
  "Not a student set": ["bundle"],
};

const DIACRITICS = /[\u0640\u064b-\u0652\u0670]/g;

function tokens(value: string): string[] {
  return value
    .replace(DIACRITICS, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function conceptsIn(value: string): Set<Concept> {
  const found = new Set<Concept>();
  const words = tokens(value);
  for (const concept of Object.keys(WORDS) as Concept[])
    if (words.some((word) => WORDS[concept].some((stem) => word.includes(stem))))
      found.add(concept);
  return found;
}

function allowedFor(key: string): Set<Concept> {
  return new Set<Concept>([
    ...NAMES.filter(([pattern]) => pattern.test(key)).map(([, concept]) => concept),
    ...(ALSO[key] ?? []),
  ]);
}

/** Every way one bundle's copy breaks the vocabulary, as readable lines. */
function violations(bundle: string, entries: Record<string, string>): string[] {
  const findings: string[] = [];
  for (const [key, value] of Object.entries(entries)) {
    for (const retired of RETIRED)
      if (value.includes(retired.word))
        findings.push(`${bundle} "${key}": ${value} — ${retired.why}`);
    const allowed = allowedFor(key);
    if (!allowed.size) continue;
    const found = conceptsIn(value);
    for (const concept of found)
      if (!allowed.has(concept))
        findings.push(
          `${bundle} "${key}": ${value} — uses the ${concept} word for ${[...allowed].join("/")}`,
        );
    if (![...found].some((concept) => allowed.has(concept)))
      findings.push(
        `${bundle} "${key}": ${value} — names none of ${[...allowed].join("/")} in its own word`,
      );
  }
  return findings;
}

function bundle(name: string): Record<string, string> {
  return JSON.parse(readFileSync(join(root, "packages/core/src/i18n", name), "utf8")) as Record<
    string,
    string
  >;
}

describe("ARABIC-VOCABULARY one word per concept across the three apps", () => {
  it("ARABIC-VOCABULARY no word names two of pack, kit, bundle and offer", () => {
    const owners = new Map<string, Concept[]>();
    for (const concept of Object.keys(WORDS) as Concept[])
      for (const word of WORDS[concept])
        owners.set(word, [...(owners.get(word) ?? []), concept]);
    expect(
      [...owners.entries()].filter(([, concepts]) => concepts.length > 1),
      "a word claimed by two concepts",
    ).toEqual([]);
  });

  it("ARABIC-VOCABULARY every bundle keeps the vocabulary", () => {
    const findings = BUNDLES.flatMap((name) => violations(name, bundle(name)));
    expect(findings, "Arabic copy that breaks the vocabulary").toEqual([]);
  });

  it("ARABIC-VOCABULARY the guard fails on the shapes it forbids", () => {
    const forbidden = {
      // The defect this guard was written for: a pack priced in the bundle's word.
      "Pack price": "سعر الباقة",
      // The other half: a kit and a bundle under one word.
      "Add kit to cart": "أضف الحقيبة إلى السلة",
      // A bundle in the kit's word.
      "New bundle": "طقم جديد",
      // A key about offers that names no offer.
      "Add an offer": "أضف صنفًا",
    };
    const findings = violations("fixture.json", forbidden);
    // A word from another concept also means the key names none of its own, so a key can raise
    // two findings; the guard is judged per key, not per line.
    const flagged = new Set(findings.map((line) => line.split('"')[1]));
    expect([...flagged].sort()).toEqual(Object.keys(forbidden).sort());
    expect(findings.join("\n")).toContain("حقيبة");
    expect(findings.join("\n")).toContain("طقم");
    // And the fixed copy passes the same check, so the guard is not failing on everything.
    expect(
      violations("fixture.json", {
        "Pack price": "سعر العبوة",
        "Add kit to cart": "أضف الطقم إلى السلة",
        "New bundle": "باقة جديدة",
        "Add an offer": "أضف عرضًا",
      }),
    ).toEqual([]);
  });

  it("ARABIC-VOCABULARY the guard reads the bundles the apps register", () => {
    for (const name of BUNDLES) {
      const entries = bundle(name);
      expect(Object.keys(entries).length).toBeGreaterThan(20);
    }
    expect(bundle("ar.customer.json")["Add kit to cart"]).toBe("أضف الطقم إلى السلة");
    expect(bundle("ar.management.json")["New bundle"]).toBe("باقة جديدة");
    expect(bundle("ar.base.json")["Pack price"]).toBe("سعر العبوة");
  });
});
