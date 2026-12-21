import { sampleZones } from "../domain/delivery";
import { defaultHome } from "../domain/home";
import { samplePages } from "./pages";
import {
  defaultBanners,
  categories,
  type Product,
  type Shop,
} from "../domain/shop";
import { defaultSuppliers } from "../domain/suppliers";
export function sampleCategories(): Shop["categories"] {
  const names = [
    "الترميم",
    "الأدوات",
    "علاج الجذور",
    "مستهلكات",
    "الأجهزة",
    "التقويم",
    "الطبعات",
    "القبضات",
  ];
  return categories.map((id, image) => ({
    id,
    name: id,
    ar: names[image],
    image,
    template: id,
    listed: true,
    version: 1,
  }));
}
const catalog: [
  string,
  string,
  string,
  number,
  number,
  number,
  number,
  number?,
][] = [
  [
    "Filtek Universal Composite A2",
    "كومبوزيت فيلتك يونيفرسال A2",
    "3M",
    0,
    0,
    1250,
    97,
    1500,
  ],
  ["LED Curing Light", "جهاز تصليب ضوئي", "Woodpecker", 4, 4, 2450, 86],
  [
    "Nitrile Examination Gloves • 100",
    "قفازات فحص نيتريل • ١٠٠",
    "MediTouch",
    3,
    3,
    250,
    82,
    300,
  ],
  ["High Speed Handpiece", "قبضة عالية السرعة", "NSK", 7, 7, 3200, 74],
  ["Adper Single Bond 2", "أدبر سينجل بوند ٢", "3M", 8, 0, 1100, 69],
  [
    "Rotary Files • Set of 5",
    "مبارد دوارة • ٥ قطع",
    "EndoStar",
    2,
    2,
    780,
    65,
    950,
  ],
  ["Mirror & Probe Set", "طقم مرآة ومسبار", "Medesy", 1, 1, 375, 59],
  [
    "Orthodontic Study Model",
    "نموذج لدراسة التقويم",
    "OrthoPro",
    5,
    5,
    950,
    45,
  ],
  [
    "Silicone Impression Putty",
    "معجون طبعات السيليكون",
    "Zhermack",
    6,
    6,
    1450,
    39,
    1650,
  ],
  [
    "Extraction Forceps • Set of 3",
    "كلابات خلع • ٣ قطع",
    "Medesy",
    9,
    1,
    1850,
    32,
  ],
  ["Surgical Masks • 50", "كمامات طبية • ٥٠", "MediTouch", 10, 3, 120, 25],
  [
    "Ultrasonic Scaler",
    "جهاز إزالة الجير بالموجات فوق الصوتية",
    "Woodpecker",
    11,
    4,
    4900,
    18,
  ],
  ["NiTi Files 25 mm", "مبارد نيكل تيتانيوم ٢٥ مم", "EndoStar", 2, 2, 680, 0],
  ["Pro LED Light Plus", "جهاز تصليب برو بلس", "DentPro", 4, 4, 3100, 0],
  ["Surgical Masks • 25", "كمامات طبية • ٢٥", "MediTouch", 10, 3, 90, 0],
];
export function seed(): Shop {
  const products = catalog
    .map<Product>(
      ([name, ar, brand, image, category, units, sales, old], i) => ({
        id: "D" + (101 + i),
        version: 1,
        // A deterministic date per product, so "newest" is stable across runs.
        addedAt: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
        specs: [],
        offers: [],
        name,
        ar,
        brand,
        image,
        category: categories[category],
        sales,
        price: units * 100,
        original: old ? old * 100 : undefined,
        pack:
          i === 2
            ? { size: 10, price: 225000 }
            : i === 10
              ? { size: 5, price: 55000, original: 60000 }
              : undefined,
        stock: [32, 15, 86, 7, 12, 42, 20, 4, 34, 36, 77, 11, 27, 12, 61][i],
        status: i === 14 ? "Rejected" : i >= 12 ? "Pending" : "Published",
        owner: i % 3 === 1 || i >= 12 ? "supplier" : "admin",
        note: i === 14 ? "Please confirm the pack size." : undefined,
      }),
    )
    .reverse();
  const item = (index: number, quantity: number) => {
    const { id, name, ar, image, price, owner } =
      products[products.length - 1 - index];
    return { id, name, ar, price, image, quantity, owner };
  };
  return {
    suppliers: defaultSuppliers(),
    customers: [],
    products,
    reviews: [],
    banners: defaultBanners(),
    zones: sampleZones(),
    addresses: [],
    categories: sampleCategories(),
    proposals: [],
    pages: samplePages(),
    home: defaultHome(),
    accent: "Ocean",
    settings: { submissions: true, review: true, multiSupplierCart: true },
    saved: [],
    lists: [],
    followedSuppliers: [],
    recentlyViewed: [],
    cart: [
      { id: "D101", quantity: 1 },
      { id: "D103", quantity: 1 },
    ],
    orders: [
      {
        id: "1048",
        date: "2026-12-18",
        stage: "Processing",
        cases: [],
        shipments: [],
        items: [item(1, 1), item(2, 3)],
      },
      {
        id: "1047",
        date: "2026-12-16",
        stage: "Shipped",
        cases: [],
        shipments: [],
        items: [item(5, 2)],
      },
      {
        id: "1046",
        date: "2026-12-10",
        stage: "Delivered",
        cases: [],
        shipments: [],
        items: [item(0, 3), item(3, 1)],
      },
      {
        id: "1045",
        date: "2026-12-09",
        stage: "Shipped",
        cases: [],
        shipments: [],
        items: [item(4, 2), item(7, 1)],
      },
      {
        id: "1044",
        date: "2026-12-06",
        stage: "Delivered",
        cases: [],
        shipments: [],
        items: [item(10, 5), item(6, 2)],
      },
      {
        id: "1043",
        date: "2026-11-29",
        stage: "Delivered",
        cases: [],
        shipments: [],
        items: [item(1, 1), item(7, 2)],
      },
    ],
  };
}
