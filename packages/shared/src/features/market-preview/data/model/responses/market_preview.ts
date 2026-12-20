import { z } from "zod";

export const suppliers = [
  {
    name: "Nile Supply",
    initials: "NS",
    rating: 4.9,
    fee: 6000,
    days: 1,
    area: "Cairo & Giza",
    policy: "Sealed packs only",
  },
  {
    name: "Cairo Dental",
    initials: "CD",
    rating: 4.8,
    fee: 2000,
    days: 2,
    area: "Greater Cairo",
    policy: "Request a pickup",
  },
  {
    name: "Delta Dental",
    initials: "DD",
    rating: 4.7,
    fee: 0,
    days: 3,
    area: "Cairo & the Delta",
    policy: "Contact the store first",
  },
];
export const catalog = [
  {
    brand: "3M",
    name: "Filtek Z250",
    ref: "Z250",
    image: 0,
    category: "Restorative",
    spec: "Hybrid composite · 4 g",
    option: "Shade",
    values: ["A1", "A2", "A3", "B1"],
    formats: ["Syringe", "Capsules"],
    base: 85000,
    pack: 4,
  },
  {
    brand: "MediTouch",
    name: "Nitrile gloves",
    ref: "GL100",
    image: 3,
    category: "Disposables",
    spec: "Powder-free nitrile · 100 gloves",
    option: "Size",
    values: ["S", "M", "L"],
    formats: ["Box"],
    base: 25000,
    pack: 10,
  },
  {
    brand: "EndoStar",
    name: "Rotary files",
    ref: "RF25",
    image: 2,
    category: "Endodontics",
    spec: "NiTi · 25 mm · .06",
    option: "Tip size",
    values: ["20", "25", "30"],
    formats: ["Set of 5"],
    base: 78000,
    pack: 3,
  },
  {
    brand: "OrthoPro",
    name: "Study model",
    ref: "OM2",
    image: 5,
    category: "Orthodontics",
    spec: "Metal brackets · .022",
    option: "Arch",
    values: ["Upper", "Lower"],
    formats: ["Single"],
    base: 95000,
    pack: 2,
  },
  {
    brand: "MediTouch",
    name: "Surgical masks",
    ref: "SM50",
    image: 10,
    category: "Disposables",
    spec: "Three layers · 50 masks",
    option: "Color",
    values: ["Blue", "White"],
    formats: ["Box"],
    base: 15000,
    pack: 5,
  },
  {
    brand: "3M",
    name: "Universal composite",
    ref: "UC4",
    image: 0,
    category: "Restorative",
    spec: "Universal composite · 4 g",
    option: "Shade",
    values: ["A1", "A2", "A3"],
    formats: ["Syringe", "Capsules"],
    base: 125000,
    pack: 4,
  },
].map((p, id) => ({ ...p, id, gtin: "0622000000100" + id }));
export type Item = (typeof catalog)[number];
const index = (count: number) => z.int().min(0).lt(count);
const seller = index(suppliers.length);
const product = index(catalog.length);
const choice = z
  .object({
    product,
    seller,
    value: z.int(),
    format: z.int(),
    pack: z.boolean(),
  })
  .refine(
    (c) =>
      !!catalog[c.product]?.values[c.value] &&
      !!catalog[c.product].formats[c.format],
  );
export type Choice = z.infer<typeof choice>;
export const defaultChoice = (product = 0, seller = 0): Choice => ({
  product,
  seller,
  value: 1,
  format: 0,
  pack: false,
});
export const keyOf = (c: Choice) =>
  [c.product, c.seller, c.value, c.format, Number(c.pack)].join("-");
export function parseChoice(key: string) {
  const [product, seller, value, format, pack] = key.split("-").map(Number);
  const result = choice.safeParse({
    product,
    seller,
    value,
    format,
    pack: !!pack,
  });
  return result.success && keyOf(result.data) === key ? result.data : undefined;
}
const amount = z.int().positive().max(99999999);
const line = z.object({
  choice,
  price: amount,
  quantity: z.int().min(1).max(999),
});
export type Line = z.infer<typeof line>;
export const stages = [
  "New",
  "Processing",
  "Ready to ship",
  "Shipped",
  "Delivered",
  "Delayed",
  "Cancelled",
] as const;
const delivery = z.object({
  seller,
  fee: z.int().nonnegative(),
  stage: z.enum(stages),
  lines: z.array(line),
});
const order = z.object({ id: z.string(), deliveries: z.array(delivery) });
export type Delivery = z.infer<typeof delivery>;
export type MarketOrder = z.infer<typeof order>;
const offer = z.object({
  price: amount,
  stock: z.int().min(0).max(999),
  sku: z.string(),
  batch: z.string(),
  expiry: z.string(),
  warehouse: z.string(),
  discount: z.int().min(0).max(90),
});
const status = z.enum(["Pending", "Rejected", "Approved"]);
const profile = z.object({
  fee: z.int().min(0).max(999999),
  days: z.int().min(1).max(30),
  area: z.string(),
  policy: z.string(),
  description: z.string(),
  cover: index(3),
});
const records = <T extends z.ZodType>(type: T) => z.record(z.string(), type);
export const previewSchema = z.object({
  cart: z.array(line),
  orders: z.array(order),
  offers: records(offer),
  profiles: z.array(profile).length(3),
  submissions: z.array(
    z.object({
      seller,
      name: z.string(),
      brand: z.string(),
      ref: z.string(),
      gtin: z.string(),
      spec: z.string(),
      document: z.string(),
      category: z.string(),
      status,
      note: z.string(),
    }),
  ),
  applications: records(status),
  feedback: records(z.string()).default({}),
  drafts: records(records(z.string())).default({}),
  accounts: records(z.string()),
  memberships: records(z.string()),
  permissions: records(z.array(z.string())),
  invitations: z.array(
    z.object({ organization: z.string(), role: z.string() }),
  ),
  returns: records(z.string()),
  log: z.array(
    z.object({ scope: z.string(), action: z.string(), target: z.string() }),
  ),
  favorites: z.array(seller),
  saved: z.array(choice),
  alerts: records(amount),
  reminders: records(z.string()),
  lists: records(z.array(choice)),
  requests: records(z.string()),
  recent: z.array(product),
});
export type Preview = z.infer<typeof previewSchema>;
export function samplePreview(): Preview {
  const composite = { choice: defaultChoice(0, 1), price: 87000, quantity: 1 };
  const gloves = { choice: defaultChoice(1), price: 25000, quantity: 2 };
  return {
    cart: [gloves, composite],
    orders: [
      {
        id: "K-2048",
        deliveries: [
          {
            seller: 0,
            fee: 6000,
            stage: "Delivered",
            lines: [
              {
                ...gloves,
                choice: { ...gloves.choice, pack: true },
                quantity: 1,
                price: 220000,
              },
              { choice: defaultChoice(2), price: 78000, quantity: 1 },
            ],
          },
          {
            seller: 1,
            fee: 2000,
            stage: "Delayed",
            lines: [{ ...composite, price: 81000 }],
          },
        ],
      },
      ...suppliers.map((s, i): MarketOrder => ({
        id: "K-" + (2047 - i),
        deliveries: [
          {
            seller: i,
            fee: s.fee,
            stage: "New",
            lines: [
              {
                choice: defaultChoice(0, i),
                quantity: 1,
                price: 85000 + i * 2000,
              },
            ],
          },
        ],
      })),
    ],
    profiles: suppliers.map((s) => ({
      ...s,
      description: "Dental supplies for clinics and students",
      cover: 0,
    })),
    offers: {},
    drafts: {},
    feedback: {},
    submissions: suppliers.map((_, seller) => ({
      seller,
      name: "Flex file " + (seller + 20),
      brand: "EndoStar",
      category: "Endodontics",
      ref: "FF" + seller,
      gtin: "062200000011" + seller,
      spec: "NiTi · 25 mm",
      document: "IFU.pdf",
      status: "Rejected",
      note: "Specify the taper.",
    })),
    applications: {
      "Alex Dental": "Pending",
      "Pearl Depot": "Rejected",
      "Sinai Med": "Pending",
      "Oral Plus": "Approved",
    },
    accounts: {},
    memberships: {},
    permissions: {},
    invitations: [],
    returns: {},
    log: [],
    favorites: [0],
    saved: [defaultChoice(1)],
    alerts: {},
    reminders: {},
    lists: {
      "Monthly supplies": [defaultChoice(1), defaultChoice(4)],
      "Room 2": [defaultChoice()],
    },
    requests: {},
    recent: [],
  };
}
export function quote(state: Preview, c: Choice) {
  const p = catalog[c.product],
    profile = state.profiles[c.seller];
  const base = p.base + c.seller * 2000 + c.format * 12000;
  const offer = state.offers[keyOf(c)] ?? {
    price: c.pack ? (base * p.pack * 9) / 10 : base,
    stock:
      c.product === 2 && c.seller === 0
        ? 0
        : c.product === 4
          ? 3
          : 24 + c.seller * 5,
    sku: suppliers[c.seller].initials + "-" + p.ref + "-" + keyOf(c),
    warehouse: "Cairo",
    batch: "B-72",
    expiry: "2028-10-01",
    discount: 0,
  };
  const price = Math.max(
    1,
    Math.round((offer.price * (100 - offer.discount)) / 100),
  );
  return {
    ...offer,
    regular: offer.price,
    price,
    total: price + profile.fee,
    ...profile,
  };
}
export const subtotal = (lines: Line[]) =>
  lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
export function groupCart(state: Preview): Delivery[] {
  return state.profiles.flatMap(({ fee }, seller) => {
    const lines = state.cart.filter((l) => l.choice.seller === seller);
    return lines.length ? [{ lines, seller, fee, stage: "New" as const }] : [];
  });
}
export const toggle = <T>(items: T[], item: T) =>
  items.includes(item) ? items.filter((i) => i !== item) : [...items, item];
