import { PrismaClient, type Prisma } from "@prisma/client";
import { hashPassword } from "../auth/password.js";

/**
 * The development seed: four suppliers, the eight categories, a catalogue with per-seller
 * offers, the three accounts a person signs in with, the delivery tree, the storefront content
 * and the payment methods the admin edits.
 *
 * It is idempotent by construction — every row is written with a fixed id and `upsert` — so
 * running it twice leaves the database in the same state, and running it against a database
 * somebody has been clicking in adds the seed rows without wiping their work.
 */

const ACCOUNTS = {
  admin: { email: "admin@kelancare.example", password: "Admin#2026", name: "Super admin" },
  supplier: { email: "supplier@kelancare.example", password: "Supplier#2026", name: "Kelancare Supply" },
  customer: {
    email: "clinic@example.com",
    password: "Customer#2026",
    name: "Nile Smile Dental Clinic",
    phone: "+201010000000",
  },
} as const;

const SUPPLIERS = [
  {
    id: "kelancare-supply",
    name: "Kelancare Supply",
    nameAr: "كيلان كير سبلاي",
    initials: "KS",
    fee: 4500,
    prepDays: 1,
    rating: 4.9,
    area: "Cairo & Giza",
    policy: "Sealed packs only",
    returnWindowDays: 14,
    returnPolicy: "Unopened items in their original packaging.",
    returnPolicyAr: "المنتجات غير المفتوحة بغلافها الأصلي.",
  },
  {
    id: "nile-supply",
    name: "Nile Supply",
    nameAr: "نايل سبلاي",
    initials: "NS",
    fee: 5000,
    prepDays: 2,
    rating: 4.7,
    area: "Cairo",
    policy: "Sealed packs only",
    returnWindowDays: 10,
    returnPolicy: "Unopened items in their original packaging.",
    returnPolicyAr: "المنتجات غير المفتوحة بغلافها الأصلي.",
  },
  {
    id: "cairo-dental",
    name: "Cairo Dental",
    nameAr: "كايرو دنتال",
    initials: "CD",
    fee: null,
    prepDays: 3,
    rating: 4.5,
    area: "Giza",
    policy: "Clinic packs only",
    returnWindowDays: 7,
    returnPolicy: "Unopened items within the return window.",
    returnPolicyAr: "المنتجات غير المفتوحة داخل مدة الإرجاع.",
  },
  {
    id: "delta-dental",
    name: "Delta Dental",
    nameAr: "دلتا دنتال",
    initials: "DD",
    fee: 6000,
    prepDays: 4,
    rating: 4.3,
    area: "Delta",
    policy: "No returns on opened packs",
    returnWindowDays: 7,
    returnPolicy: "Unopened items within the return window.",
    returnPolicyAr: "المنتجات غير المفتوحة داخل مدة الإرجاع.",
  },
] as const;

const CATEGORIES = [
  ["Restorative", "الترميم"],
  ["Instruments", "الأدوات"],
  ["Endodontics", "علاج الجذور"],
  ["Disposables", "مستهلكات"],
  ["Equipment", "الأجهزة"],
  ["Orthodontics", "التقويم"],
  ["Impression", "الطبعات"],
  ["Handpieces", "القيبضات"],
] as const;

const LINES: { brand: string; name: string; ar: string; category: string; price: number }[] = [
  { brand: "3M", name: "Z350 XT Universal Restorative", ar: "حشو زد ٣٥٠ إكس تي يونيفرسال", category: "Restorative", price: 125000 },
  { brand: "Dentsply", name: "Ceram.x SphereTEC Composite", ar: "كومبوزيت سيرام إكس", category: "Restorative", price: 98000 },
  { brand: "GC", name: "Fuji IX GP Glass Ionomer", ar: "زجاج أيونومر فوجي ٩", category: "Restorative", price: 64000 },
  { brand: "Kerr", name: "OptiBond Solo Plus", ar: "أوبتي بوند سولو بلس", category: "Restorative", price: 47000 },
  { brand: "Hu-Friedy", name: "Explorer Probe Double Ended", ar: "مسبار مزدوج الطرف", category: "Instruments", price: 34000 },
  { brand: "Karl Storz", name: "Mouth Mirror No. 5", ar: "مرآة فم رقم ٥", category: "Instruments", price: 21000 },
  { brand: "Medesy", name: "Curette Gracey 13/14", ar: "كيريت جريسي ١٣/١٤", category: "Instruments", price: 56000 },
  { brand: "Dentsply", name: "ProTaper Gold Rotary Files", ar: "ملفات بروتيبر جولد", category: "Endodontics", price: 189000 },
  { brand: "VDW", name: "Reciproc Blue File", ar: "ملف ريسيبروك بلو", category: "Endodontics", price: 142000 },
  { brand: "Meta", name: "Meta Pex Sealer", ar: "سيلر ميتا بكس", category: "Endodontics", price: 78000 },
  { brand: "Ansell", name: "Nitrile Gloves Powder Free", ar: "قفازات نيتريل بدون بودرة", category: "Disposables", price: 32000 },
  { brand: "3M", name: "Surgical Mask Type IIR", ar: "كمامة جراحية", category: "Disposables", price: 18000 },
  { brand: "Kerr", name: "Cotton Rolls", ar: "لفات قطن", category: "Disposables", price: 9000 },
  { brand: "A-dec", name: "Delivery Unit 500", ar: "وحدة توصيل ٥٠٠", category: "Equipment", price: 2450000 },
  { brand: "Woodpecker", name: "LED Curing Light", ar: "ضوء علاج بالليد", category: "Equipment", price: 320000 },
  { brand: "Sirona", name: "Intraoral Camera", ar: "كاميرا داخل الفم", category: "Equipment", price: 890000 },
  { brand: "Forestadent", name: "Metal Brackets Kit", ar: "طقم براكتات معدنية", category: "Orthodontics", price: 210000 },
  { brand: "Ormco", name: "NiTi Archwire 0.016", ar: "سلك أرش ٠.٠١٦", category: "Orthodontics", price: 46000 },
  { brand: "3M", name: "Transbond XT Adhesive", ar: "لاصق ترانسبوند", category: "Orthodontics", price: 59000 },
  { brand: "Zhermack", name: "Elite HD+ Impression", ar: "طبعات إيليت إتش دي", category: "Impression", price: 87000 },
  { brand: "3M", name: "Impregum Soft", ar: "إمبريجم سوفت", category: "Impression", price: 132000 },
  { brand: "Kerr", name: "Alginate Hydrogum 5", ar: "ألجينات هيدروجوم ٥", category: "Impression", price: 38000 },
  { brand: "NSK", name: "High Speed Handpiece Pana Air", ar: "قيبضة باناإير", category: "Handpieces", price: 245000 },
  { brand: "Kavo", name: "Low Speed Handpiece", ar: "قيبضة سرعة منخفضة", category: "Handpieces", price: 178000 },
  { brand: "Bien-Air", name: "Turbine Handpiece", ar: "قيبضة توربين", category: "Handpieces", price: 298000 },
];

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export async function seed(prisma: PrismaClient, log: (line: string) => void = console.log) {
  for (const supplier of SUPPLIERS) {
    await prisma.supplier.upsert({
      where: { id: supplier.id },
      update: { ...supplier },
      create: { ...supplier, status: "ACTIVE" },
    });
  }
  log(`suppliers: ${SUPPLIERS.length}`);

  for (const [index, [name, ar]] of CATEGORIES.entries()) {
    await prisma.category.upsert({
      where: { id: slug(name) },
      update: { nameEn: name, nameAr: ar, sortOrder: index },
      create: {
        id: slug(name),
        nameEn: name,
        nameAr: ar,
        template: name,
        listed: true,
        sortOrder: index,
      },
    });
  }
  log(`categories: ${CATEGORIES.length}`);

  let offers = 0;
  for (const [index, line] of LINES.entries()) {
    const productId = `p-${slug(line.brand)}-${slug(line.name)}`;
    await prisma.product.upsert({
      where: { id: productId },
      update: { nameEn: line.name, nameAr: line.ar, brand: line.brand },
      create: {
        id: productId,
        categoryId: slug(line.category),
        supplierId: "kelancare-supply",
        nameEn: line.name,
        nameAr: line.ar,
        brand: line.brand,
        descriptionEn: `${line.name} by ${line.brand}.`,
        descriptionAr: `${line.ar} من ${line.brand}.`,
        specs: ["Sealed pack", "Clinic grade"],
        status: "PUBLISHED",
        sales: 0,
      },
    });

    // The product's own seller always offers it; two of every three also have a second seller,
    // which is what makes the per-seller offer model visible in the UI.
    const sellers = index % 3 === 0 ? ["kelancare-supply", "nile-supply"] : ["kelancare-supply"];
    for (const [sellerIndex, supplierId] of sellers.entries()) {
      const price = line.price + sellerIndex * 3500;
      await prisma.offer.upsert({
        where: { productId_supplierId_packSize: { productId, supplierId, packSize: 0 } },
        update: { price: BigInt(price), stock: 40 + index, status: "PUBLISHED" },
        create: {
          productId,
          supplierId,
          price: BigInt(price),
          originalPrice: sellerIndex === 0 ? BigInt(price + 8000) : null,
          stock: 40 + index,
          packSize: 0,
          status: "PUBLISHED",
        },
      });
      offers += 1;
    }
  }
  log(`products: ${LINES.length}, offers: ${offers}`);

  // The three accounts.
  const adminHash = await hashPassword(ACCOUNTS.admin.password);
  const supplierHash = await hashPassword(ACCOUNTS.supplier.password);
  const customerHash = await hashPassword(ACCOUNTS.customer.password);

  await prisma.user.upsert({
    where: { email: ACCOUNTS.admin.email },
    update: { passwordHash: adminHash, role: "ADMIN", status: "ACTIVE", adminRole: "OWNER" },
    create: {
      email: ACCOUNTS.admin.email,
      role: "ADMIN",
      status: "ACTIVE",
      adminRole: "OWNER",
      passwordHash: adminHash,
    },
  });

  const supplierUser = await prisma.user.upsert({
    where: { email: ACCOUNTS.supplier.email },
    update: { passwordHash: supplierHash, role: "SUPPLIER", status: "ACTIVE" },
    create: {
      email: ACCOUNTS.supplier.email,
      role: "SUPPLIER",
      status: "ACTIVE",
      passwordHash: supplierHash,
    },
  });
  await prisma.supplierMember.upsert({
    where: { userId: supplierUser.id },
    update: { supplierId: "kelancare-supply", role: "OWNER" },
    create: { userId: supplierUser.id, supplierId: "kelancare-supply", role: "OWNER" },
  });

  const customerUser = await prisma.user.upsert({
    where: { email: ACCOUNTS.customer.email },
    update: { passwordHash: customerHash, role: "CUSTOMER", status: "ACTIVE" },
    create: {
      email: ACCOUNTS.customer.email,
      role: "CUSTOMER",
      status: "ACTIVE",
      passwordHash: customerHash,
      phone: ACCOUNTS.customer.phone,
    },
  });
  await prisma.customerProfile.upsert({
    where: { userId: customerUser.id },
    update: { name: ACCOUNTS.customer.name, phone: ACCOUNTS.customer.phone },
    create: {
      userId: customerUser.id,
      name: ACCOUNTS.customer.name,
      phone: ACCOUNTS.customer.phone,
    },
  });
  log(`accounts: ${Object.values(ACCOUNTS).map((a) => a.email).join(", ")}`);

  // The delivery tree: one country, three cities, an area or two each.
  const egypt = await prisma.country.upsert({
    where: { id: "egypt" },
    update: {},
    create: { id: "egypt", nameEn: "Egypt", nameAr: "مصر", sortOrder: 0 },
  });
  const cities = [
    { id: "cairo", nameEn: "Cairo", nameAr: "القاهرة", areas: [["maadi", "المعادي", 3500], ["nasr-city", "مدينة نصر", 4000]] },
    { id: "giza", nameEn: "Giza", nameAr: "الجيزة", areas: [["dokki", "الدقي", 4000], ["haram", "الهرم", 4500]] },
    { id: "alexandria", nameEn: "Alexandria", nameAr: "الإسكندرية", areas: [["sidi-gaber", "سيدي جابر", 6000]] },
  ] as const;
  for (const [cityIndex, city] of cities.entries()) {
    await prisma.city.upsert({
      where: { id: city.id },
      update: {},
      create: {
        id: city.id,
        countryId: egypt.id,
        nameEn: city.nameEn,
        nameAr: city.nameAr,
        sortOrder: cityIndex,
      },
    });
    for (const [areaIndex, [areaId, areaAr, fee]] of city.areas.entries()) {
      await prisma.area.upsert({
        where: { id: areaId },
        update: { fee: BigInt(fee) },
        create: {
          id: areaId,
          cityId: city.id,
          nameEn: areaId.replace(/-/g, " "),
          nameAr: areaAr,
          fee: BigInt(fee),
          sortOrder: areaIndex,
        },
      });
    }
  }
  log("zones: Egypt, 3 cities, 5 areas");

  const settings: Record<string, Prisma.InputJsonValue> = {
    submissions: true,
    review: true,
    multiSupplierCart: true,
    accent: "blue",
    defaultLanguage: "ar",
    tax: { mode: "single", rateBps: 1400 },
    cancelWindowMinutes: 30,
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  log(`settings: ${Object.keys(settings).length}`);

  // Payments: cash on delivery, Vodafone Cash and InstaPay, all editable by the admin.
  await prisma.paymentMethodConfig.upsert({
    where: { method: "COD" },
    update: { enabled: true },
    create: { method: "COD", enabled: true, instructionsAr: "الدفع عند الاستلام.", instructionsEn: "Pay on delivery." },
  });
  await prisma.paymentMethodConfig.upsert({
    where: { method: "VODAFONE_CASH" },
    update: {},
    create: {
      method: "VODAFONE_CASH",
      enabled: true,
      number: "01000000000",
      instructionsAr: "حوّل المبلغ على رقم فودافون كاش ثم أرسل صورة التحويل.",
      instructionsEn: "Transfer to the Vodafone Cash number, then send a screenshot.",
    },
  });
  await prisma.paymentMethodConfig.upsert({
    where: { method: "INSTAPAY" },
    update: {},
    create: {
      method: "INSTAPAY",
      enabled: true,
      link: "https://ipn.eg/S/kelancare/instapay/1",
      instructionsAr: "ادفع عبر إنستاباي من الرابط ثم أرسل صورة التحويل.",
      instructionsEn: "Pay through InstaPay using the link, then send a screenshot.",
    },
  });
  log("payment methods: COD, VODAFONE_CASH, INSTAPAY");

  for (const [slugName, headingAr, headingEn, bodyAr, bodyEn] of [
    ["about", "من نحن", "About us", "متجر مستلزمات طب الأسنان.", "Dental supplies for clinics."],
    ["privacy", "سياسة الخصوصية", "Privacy", "نحفظ بياناتك ولا نشاركها.", "We keep your data private."],
    ["returns", "سياسة الإرجاع", "Returns", "الإرجاع خلال ١٤ يومًا.", "Returns within 14 days."],
    ["delivery", "التوصيل", "Delivery", "التوصيل داخل القاهرة والجيزة والإسكندرية.", "Delivery inside Cairo, Giza and Alexandria."],
  ] as const) {
    await prisma.storePage.upsert({
      where: { slug_language: { slug: slugName.toUpperCase() as never, language: "AR" } },
      update: {},
      create: {
        slug: slugName.toUpperCase() as never,
        language: "AR",
        blocks: [{ heading: headingAr, body: bodyAr }],
      },
    });
    await prisma.storePage.upsert({
      where: { slug_language: { slug: slugName.toUpperCase() as never, language: "EN" } },
      update: {},
      create: {
        slug: slugName.toUpperCase() as never,
        language: "EN",
        blocks: [{ heading: headingEn, body: bodyEn }],
      },
    });
  }
  log("store pages: 4 slugs x 2 languages");

  for (const [index, [id, slot, targetType]] of [
    ["banner-hero", "HERO", "SHOP_ALL"],
    ["banner-offers", "OFFERS", "OFFERS"],
    ["banner-consumables", "CONSUMABLES", "CATEGORY"],
  ].entries()) {
    await prisma.banner.upsert({
      where: { id },
      update: {},
      create: {
        id,
        slot: slot as never,
        targetType: targetType as never,
        targetId: targetType === "CATEGORY" ? "disposables" : null,
        sortOrder: index,
      },
    });
  }
  log("banners: 3");

  for (const [index, [id, kind]] of [
    ["home-hero", "HERO"],
    ["home-featured", "FEATURED"],
    ["home-categories", "CATEGORIES"],
    ["home-offers", "OFFERS"],
    ["home-best", "BEST_SELLERS"],
  ].entries()) {
    await prisma.homeSection.upsert({
      where: { id },
      update: {},
      create: {
        id,
        kind: kind as never,
        headingEn: kind.replace(/_/g, " ").toLowerCase(),
        headingAr: kind.replace(/_/g, " ").toLowerCase(),
        sortOrder: index,
        content: {},
      },
    });
  }
  log("home sections: 5");
}

export { ACCOUNTS };
