import type { Category } from "../../domain/shop";

/**
 * The catalogue blueprint the demo marketplace is generated from. One entry is a product
 * family a supplier sells in one or more brands, with a realistic Egyptian price band in
 * pounds. The generator multiplies each family by its brands, its configuration variants and
 * its pack sizes, so five thousand products still read like a real dental catalogue instead of
 * five thousand copies of the same name.
 */
export type Variant = { group: string; values: string[]; initial: string };
export type Family = {
  en: string;
  ar: string;
  brands: string[];
  /** Retail band in whole Egyptian pounds, before the supplier's own pricing. */
  price: [number, number];
  /** Cell in the bundled product sprite sheet (4 × 3), the same imagery the app already uses. */
  image: number;
  variant?: Variant;
  /** Pack size offered next to the single unit, and the unit it multiplies. */
  pack?: { sizes: number[]; discount: number };
  specs?: string[];
};

const f = (
  en: string,
  ar: string,
  brands: string[],
  min: number,
  max: number,
  image: number,
  extra: Partial<Family> = {},
): Family => ({ en, ar, brands, price: [min, max], image, ...extra });

const shade: Variant = {
  group: "Shade",
  values: ["A1", "A2", "A3", "A3.5", "B1", "B2"],
  initial: "A2",
};
const gloveSize: Variant = {
  group: "Glove size",
  values: ["XS", "S", "M", "L", "XL"],
  initial: "M",
};
const fileLength: Variant = {
  group: "File length",
  values: ["21 mm", "25 mm", "31 mm"],
  initial: "25 mm",
};
const traySize: Variant = {
  group: "Tray size",
  values: ["Small", "Medium", "Large"],
  initial: "Medium",
};
const wireSize: Variant = {
  group: "Archwire size",
  values: ["0.014", "0.016", "0.018", "0.020"],
  initial: "0.016",
};
const forcepsType: Variant = {
  group: "Pattern",
  values: ["Upper anterior", "Upper molar", "Lower anterior", "Lower molar"],
  initial: "Upper anterior",
};
const setting: Variant = {
  group: "Setting time",
  values: ["Normal set", "Fast set"],
  initial: "Normal set",
};
const headSize: Variant = {
  group: "Head size",
  values: ["Standard", "Miniature"],
  initial: "Standard",
};

export const blueprint: Record<Category, Family[]> = {
  Restorative: [
    f("Filtek Z250 Universal Composite", "كومبوزيت فيلتك Z250 يونيفرسال", ["3M"], 950, 1400, 0, { variant: shade, pack: { sizes: [4], discount: 0.92 } }),
    f("Filtek Z350 XT Composite", "كومبوزيت فيلتك Z350 XT", ["3M"], 1100, 1650, 0, { variant: shade }),
    f("Tetric N-Ceram Composite", "كومبوزيت تيتريك إن سيرام", ["Ivoclar"], 1050, 1550, 0, { variant: shade }),
    f("Charisma Classic Composite", "كومبوزيت كاريزما كلاسيك", ["Kulzer"], 780, 1200, 0, { variant: shade }),
    f("Gradia Direct Composite", "كومبوزيت جراديا دايركت", ["GC"], 900, 1350, 0, { variant: shade }),
    f("Omnichroma Universal Composite", "كومبوزيت أومني كروما يونيفرسال", ["Tokuyama"], 1250, 1700, 0),
    f("Adper Single Bond 2 Adhesive", "لاصق أدبر سينجل بوند ٢", ["3M"], 700, 1150, 0),
    f("OptiBond Solo Plus Adhesive", "لاصق أوبتي بوند سولو بلس", ["Kerr"], 850, 1250, 0),
    f("Prime & Bond Universal Adhesive", "لاصق برايم آند بوند يونيفرسال", ["Dentsply"], 900, 1400, 0),
    f("Fuji IX GP Glass Ionomer", "زجاج أيونومر فوجي IX", ["GC"], 750, 1150, 0, { variant: shade }),
    f("Riva Self Cure Glass Ionomer", "زجاج أيونومر ريفا سيلف كيور", ["SDI"], 650, 980, 0),
    f("Cavit Temporary Filling", "حشو مؤقت كافيت", ["3M"], 250, 450, 0),
    f("Etchant Gel 37% Phosphoric", "جل تحميض فوسفوريك ٣٧٪", ["Kerr", "Ivoclar"], 180, 330, 0),
    f("Composite Polishing Kit", "طقم تلميع كومبوزيت", ["Shofu"], 450, 850, 0),
  ],
  Instruments: [
    f("Mirror & Probe Set", "طقم مرآة ومسبار", ["Medesy", "Hu-Friedy"], 350, 720, 1, { variant: { group: "Mirror size", values: ["No. 4", "No. 5"], initial: "No. 4" } }),
    f("Periodontal Probe CP-11", "مسبار لثة CP-11", ["Hu-Friedy", "LM"], 280, 540, 1),
    f("Sickle Scaler", "مكشطة سيكل", ["LM", "Hu-Friedy"], 320, 620, 1),
    f("Gracey Curette Set", "طقم كيريت جريسي", ["Hu-Friedy", "Medesy"], 1400, 2650, 1),
    f("Extraction Forceps", "كلابات خلع", ["Medesy", "Hu-Friedy"], 850, 1900, 1, { variant: forcepsType }),
    f("Root Elevator", "رافعة جذور", ["Medesy"], 550, 1100, 1),
    f("Suture Scissors", "مقص خيوط جراحية", ["Medesy"], 480, 920, 1),
    f("Surgical Curette", "كيريت جراحي", ["Medesy"], 620, 1200, 1),
    f("Composite Instrument Set", "طقم أدوات كومبوزيت", ["LM"], 700, 1400, 1),
    f("Matrix Band Retainer", "حامل شرائح ماتريكس", ["Hu-Friedy"], 900, 1650, 1),
    f("Articulating Paper • 100", "ورق تعليم الإطباق • ١٠٠", ["Bausch"], 150, 310, 1),
    f("Cotton Forceps", "ملقط قطن", ["Medesy"], 220, 430, 1),
    f("Cement Spatula", "سپاتولا أسمنت", ["LM"], 180, 390, 1),
  ],
  Endodontics: [
    f("ProTaper Gold Rotary Files", "مبارد بروتيپر جولد دوارة", ["Dentsply"], 950, 1500, 2, { variant: { group: "Sequence", values: ["SX–F1", "SX–F2", "SX–F3"], initial: "SX–F2" } }),
    f("K-Files", "مبارد K", ["Mani"], 180, 390, 2, { variant: fileLength }),
    f("Hedstrom Files", "مبارد هيدستروم", ["Mani"], 190, 370, 2, { variant: fileLength }),
    f("Reciproc Blue File", "مبرد ريسيبروك بلو", ["VDW"], 550, 920, 2),
    f("XP-endo Shaper", "مبرد إكس بي إندو شيبير", ["FKG"], 950, 1500, 2),
    f("Paper Points", "نقاط ورقية", ["META"], 120, 270, 2, { variant: fileLength }),
    f("Gutta Percha Points", "نقاط جوتا بيركا", ["META"], 130, 290, 2, { variant: fileLength }),
    f("Sodium Hypochlorite 5.25%", "هيبوكلوريت صوديوم ٥.٢٥٪", ["Cerkamed"], 90, 190, 2),
    f("EDTA Solution 17%", "محلول إيدتا ١٧٪", ["Cerkamed"], 110, 220, 2),
    f("Rotary Endo Motor", "موتور جذور دوار", ["Woodpecker"], 4200, 7600, 2),
    f("Apex Locator", "جهاز تحديد قمة الجذر", ["Woodpecker"], 3800, 6900, 2),
    f("Gates Glidden Drills", "بنط جيتس جلِدن", ["Mani"], 160, 330, 2),
    f("Barbed Broaches", "مبارد شوكية", ["Mani"], 140, 300, 2),
    f("Endo Organizer Box", "علبة تنظيم أدوات الجذور", ["Medesy"], 350, 720, 2),
  ],
  Disposables: [
    f("Nitrile Examination Gloves • 100", "قفازات فحص نيتريل • ١٠٠", ["MediTouch", "Ansell", "Hartmann"], 240, 430, 3, { variant: gloveSize, pack: { sizes: [10], discount: 0.9 } }),
    f("Latex Powder-Free Gloves • 100", "قفازات لاتكس بدون بودرة • ١٠٠", ["MediTouch", "Ansell"], 210, 390, 3, { variant: gloveSize, pack: { sizes: [10], discount: 0.9 } }),
    f("Surgical Masks • 50", "كمامات جراحية • ٥٠", ["MediTouch", "Hartmann"], 90, 190, 3, { pack: { sizes: [5], discount: 0.88 } }),
    f("3-Ply Earloop Masks • 50", "كمامات ٣ طبقات • ٥٠", ["MediTouch"], 70, 150, 3, { pack: { sizes: [10], discount: 0.85 } }),
    f("Cotton Rolls • 500", "لفائف قطن • ٥٠٠", ["Rocko"], 120, 250, 3),
    f("Saliva Ejectors • 100", "شفاطات لعاب • ١٠٠", ["Rocko"], 80, 170, 3),
    f("Disposable Bibs • 50", "مفارش استخدام واحد • ٥٠", ["MediTouch"], 140, 270, 3),
    f("Air-Water Syringe Tips • 250", "أطراف محقن هواء وماء • ٢٥٠", ["Rocko"], 110, 230, 3),
    f("Suction Tips • 100", "أطراف شفط • ١٠٠", ["Rocko"], 95, 200, 3),
    f("Dental Needles 30G • 100", "إبر أسنان ٣٠G • ١٠٠", ["Septodont"], 180, 340, 3),
    f("Gauze Swabs • 100", "شاش طبي • ١٠٠", ["Rocko"], 60, 140, 3),
    f("Mixing Bowls • 50", "أطباق خلط • ٥٠", ["Rocko"], 90, 180, 3),
    f("Impression Trays", "أطباق طبعات", ["Rocko"], 220, 460, 3, { variant: traySize, pack: { sizes: [6], discount: 0.9 } }),
    f("Tray Covers • 500", "أغطية أطباق • ٥٠٠", ["Rocko"], 150, 310, 3),
    f("Disposable Cups • 1000", "أكواب استخدام واحد • ١٠٠٠", ["Rocko"], 130, 260, 3),
  ],
  Equipment: [
    f("LED Curing Light", "جهاز تصليب ضوئي LED", ["Woodpecker", "DentPro"], 2200, 4300, 4, { variant: { group: "Body color", values: ["White", "Blue"], initial: "White" } }),
    f("Ultrasonic Scaler", "جهاز إزالة الجير بالموجات", ["Woodpecker", "EMS"], 4800, 9600, 4),
    f("Autoclave Sterilizer 18 L", "جهاز تعقيم أوتوكلاف ١٨ لتر", ["Melag", "W&H"], 18000, 38000, 4),
    f("Dental Chair Unit", "كرسي أسنان متكامل", ["Runyes", "Siger"], 28000, 62000, 4),
    f("Suction Unit", "وحدة شفط", ["Dürr"], 7500, 15000, 4),
    f("Air Compressor", "ضاغط هواء", ["Airtechnic"], 6500, 13000, 4),
    f("Intraoral Camera", "كاميرا داخل الفم", ["Woodpecker"], 9500, 18000, 4),
    f("Ultrasonic Cleaner", "منظف بالموجات فوق الصوتية", ["Codyson"], 2800, 5300, 4),
    f("Amalgamator", "خلاط أملجم", ["DentPro"], 3200, 6100, 4),
    f("Water Distiller", "جهاز تقطير مياه", ["DentPro"], 4200, 7600, 4),
  ],
  Orthodontics: [
    f("Metal Brackets Kit", "طقم براكتات معدنية", ["Ormco", "3M Unitek"], 850, 1650, 5, { variant: { group: "Slot", values: ["0.018", "0.022"], initial: "0.022" } }),
    f("Ceramic Brackets Kit", "طقم براكتات سيراميك", ["Forestadent", "American Orthodontics"], 1400, 2650, 5),
    f("NiTi Archwire", "سلك أرشواير نيتي", ["3M Unitek", "Ormco"], 120, 270, 5, { variant: wireSize, pack: { sizes: [10], discount: 0.9 } }),
    f("Stainless Steel Archwire", "سلك أرشواير ستانلس", ["Ormco"], 100, 230, 5, { variant: wireSize, pack: { sizes: [10], discount: 0.9 } }),
    f("Ligature Ties • 1000", "أربطة ليجاتشر • ١٠٠٠", ["Ormco"], 150, 310, 5),
    f("Elastomeric Chains • 5 m", "سلاسل مرنة • ٥ م", ["Ormco"], 180, 370, 5),
    f("Molar Bands", "حلقات ضروس", ["3M Unitek"], 220, 460, 5),
    f("Bracket Positioning Gauge", "مسطرة تحديد البراكتات", ["Dentaurum"], 380, 720, 5),
    f("Study Model Kit", "طقم نموذج دراسة", ["OrthoPro"], 280, 540, 5),
    f("Separating Rings • 100", "حلقات فصل • ١٠٠", ["Dentaurum"], 120, 250, 5),
    f("Power Chain • 5 m", "باور تشين • ٥ م", ["American Orthodontics"], 190, 390, 5),
    f("Retainer Wire", "سلك مثبت تقويم", ["Dentaurum"], 140, 290, 5),
  ],
  Impression: [
    f("Silicone Impression Putty", "معجون طبعات سيليكون", ["Zhermack", "3M"], 850, 1500, 6, { variant: setting, pack: { sizes: [2], discount: 0.94 } }),
    f("Addition Silicone Light Body", "سيليكون إضافة لايت بودي", ["3M", "DMG"], 700, 1300, 6),
    f("Alginate Impression Material • 500 g", "ألجينات طبعات • ٥٠٠ جم", ["Cavex", "Zhermack"], 180, 360, 6),
    f("Bite Registration Material", "مادة تسجيل الإطباق", ["Kettenbach", "DMG"], 950, 1700, 6),
    f("Digital Impression Powder", "بودرة طبعات رقمية", ["3M"], 400, 760, 6),
    f("Impression Trays • Set of 6", "أطباق طبعات • ٦ قطع", ["Rocko"], 260, 530, 6, { variant: traySize }),
    f("Mixing Tips • 50", "أطراف خلط • ٥٠", ["Zhermack"], 180, 350, 6),
    f("Retraction Cord", "خيط إبعاد اللثة", ["Ultradent"], 320, 630, 6),
  ],
  Handpieces: [
    f("High Speed Handpiece", "قبضة عالية السرعة", ["NSK", "Kavo"], 2200, 4600, 7, { variant: headSize }),
    f("Low Speed Handpiece Set", "طقم قبضات منخفضة السرعة", ["NSK"], 1800, 3700, 7),
    f("Air Turbine Handpiece", "قبضة تيربين هوائية", ["Kavo", "NSK"], 2600, 5300, 7),
    f("Contra-Angle Handpiece", "قبضة كونترا أنجل", ["NSK", "Kavo"], 1100, 2400, 7),
    f("Straight Handpiece", "قبضة مستقيمة", ["NSK"], 900, 1900, 7),
    f("Electric Micromotor", "ميكروموتور كهربائي", ["Kavo", "NSK"], 5500, 11000, 7),
    f("Handpiece Maintenance Spray", "سبراي صيانة القبضات", ["NSK"], 180, 370, 7),
    f("Turbine Cartridge", "خرطوشة تيربين", ["NSK"], 850, 1650, 7),
    f("Quick Coupling", "وصلة سريعة", ["Kavo"], 550, 1100, 7),
    f("Handpiece Tubing • 2 m", "خرطوم قبضة • ٢ م", ["NSK"], 380, 760, 7),
  ],
};

/** How the five thousand products are shared out, so the catalogue looks like a real store. */
export const categoryShare: Record<Category, number> = {
  Restorative: 0.16,
  Disposables: 0.17,
  Instruments: 0.13,
  Endodontics: 0.13,
  Handpieces: 0.14,
  Orthodontics: 0.11,
  Impression: 0.09,
  Equipment: 0.07,
};

export const specsFor = (family: Family, brand: string): string[] =>
  family.specs ?? [
    `Brand: ${brand}`,
    family.pack ? `Pack of ${family.pack.sizes[0]}` : "Single unit",
    "Imported, sealed",
  ];
