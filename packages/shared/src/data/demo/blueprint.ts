import type { Category } from "../../domain/shop";

/**
 * The catalogue vocabulary the demo marketplace is built from.
 *
 * A real dental catalogue is composed the same way: a product line, the brands that make it, the
 * qualifier on the shelf, the variant it is sold in (shade, size, length) and the pack it comes
 * in. Composing those gives thousands of distinct, plausible listings without writing thousands
 * of names by hand, and no listing is ever a renamed copy of another.
 */
export type Variant = { group: string; values: string[]; initial: string };
export type Line = {
  noun: string;
  nounAr: string;
  brands: string[];
  /** Retail band in whole Egyptian pounds, before the supplier's own pricing. */
  price: [number, number];
  /** Cell in the bundled product sprite sheet (4 × 3), the imagery the app already uses. */
  image: number;
  variant?: Variant;
  /** Pack sizes this line genuinely ships in, with the discount a pack carries. */
  pack?: { sizes: number[]; discount: number };
};

const v = (group: string, values: string[], initial: string): Variant => ({
  group,
  values,
  initial,
});

const shade = v(
  "Shade",
  ["A1", "A2", "A3", "A3.5", "A4", "B1", "B2", "B3", "B4", "C1", "C2", "C3", "D2", "D3", "D4"],
  "A2",
);
const glove = v("Glove size", ["XS", "S", "M", "L", "XL"], "M");
const length = v("File length", ["21 mm", "25 mm", "31 mm"], "25 mm");
const taper = v("Tip size / taper", ["Assorted", "20 / .04", "25 / .06", "30 / .04"], "Assorted");
const tray = v("Tray size", ["Small", "Medium", "Large"], "Medium");
const wire = v("Archwire size", ["0.014", "0.016", "0.018", "0.020"], "0.016");
const pattern = v("Pattern", ["Upper anterior", "Upper molar", "Lower anterior", "Lower molar"], "Upper anterior");
const setting = v("Setting time", ["Normal set", "Fast set"], "Normal set");
const head = v("Head size", ["Standard", "Miniature"], "Standard");
const colour = v("Body colour", ["White", "Blue", "Green"], "White");
const slot = v("Slot", ["0.018", "0.022"], "0.022");
const mirror = v("Mirror size", ["No. 4", "No. 5"], "No. 4");

const l = (
  noun: string,
  nounAr: string,
  brands: string[],
  min: number,
  max: number,
  image: number,
  extra: Partial<Line> = {},
): Line => ({ noun, nounAr, brands, price: [min, max], image, ...extra });

/** How each category's lines are described on the shelf. */
export const qualifiers: Record<Category, [string, string][]> = {
  Restorative: [
    ["Universal", "يونيفرسال"],
    ["Nano-hybrid", "نانو هجين"],
    ["Micro-hybrid", "مايكرو هجين"],
    ["Radiopaque", "معتم للأشعة"],
    ["Light-cure", "ضوئي التصلب"],
    ["High-viscosity", "عالي اللزوجة"],
    ["Low-shrink", "منخفض الانكماش"],
    ["Fluoride-releasing", "مطلق للفلوريد"],
    ["Self-etch", "ذاتي التحميض"],
    ["Clinic pack", "عبوة عيادات"],
  ],
  Disposables: [
    ["Powder-free", "بدون بودرة"],
    ["Sterile", "معقم"],
    ["Latex-free", "بدون لاتكس"],
    ["Extra-thin", "رقيق إضافي"],
    ["Heavy-duty", "للخدمة الشاقة"],
    ["Nitrile", "نيتريل"],
    ["Non-sterile", "غير معقم"],
    ["High-absorbency", "عالي الامتصاص"],
    ["Reinforced", "مقوّى"],
    ["Clinic pack", "عبوة عيادات"],
  ],
  Instruments: [
    ["Stainless", "ستانلس"],
    ["Titanium-coated", "مغطى بالتيتانيوم"],
    ["Extra-fine", "دقيق إضافي"],
    ["Long-shank", "طويل الساق"],
    ["Ergonomic", "مريح لليد"],
    ["Satin-finish", "مطفي"],
    ["Double-ended", "مزدوج الطرف"],
    ["Autoclavable", "قابل للتعقيم"],
    ["Precision", "دقيق"],
    ["Clinic pack", "عبوة عيادات"],
  ],
  Endodontics: [
    ["Rotary", "دوّار"],
    ["Hand-use", "يدوي"],
    ["Nickel-titanium", "نيكل تيتانيوم"],
    ["Heat-treated", "معالج حرارياً"],
    ["Pre-sterilised", "معقم مسبقاً"],
    ["Engine-driven", "يعمل بالموتور"],
    ["Assorted", "متنوع"],
    ["Calibrated", "معاير"],
    ["Clinic pack", "عبوة عيادات"],
    ["Refill", "تعبئة"],
  ],
  Equipment: [
    ["Standard", "قياسي"],
    ["Deluxe", "ديلوكس"],
    ["Compact", "مدمج"],
    ["Clinic-grade", "لمستوى العيادات"],
    ["Portable", "محمول"],
    ["Digital", "رقمي"],
    ["High-capacity", "سعة عالية"],
    ["Low-noise", "منخفض الضجيج"],
  ],
  Orthodontics: [
    ["Standard", "قياسي"],
    ["Self-ligating", "ذاتي الربط"],
    ["Thermal", "حراري"],
    ["Pre-adjusted", "معدّل مسبقاً"],
    ["Nickel-free", "بدون نيكل"],
    ["Aesthetic", "تجميلي"],
    ["High-torque", "عزم عالي"],
    ["Low-profile", "منخفض البروز"],
  ],
  Impression: [
    ["Regular", "عادي"],
    ["Fast-set", "سريع التصلب"],
    ["Hydrophilic", "محب للماء"],
    ["High-detail", "عالي التفاصيل"],
    ["Rigid", "صلب"],
    ["Soft", "طري"],
    ["Scented", "معطر"],
    ["Dust-free", "بدون أتربة"],
  ],
  Handpieces: [
    ["Standard", "قياسي"],
    ["With LED", "مع إضاءة LED"],
    ["Torque", "عزم عالي"],
    ["Mini", "صغير"],
    ["Ceramic-bearing", "محامل سيراميك"],
    ["Anti-retraction", "مانع للارتجاع"],
    ["Self-generating", "مولد ذاتي"],
    ["Quiet", "هادئ"],
  ],
};

/**
 * Pack ladders for lines that do not name their own: a curette comes as a set of six, cotton
 * rolls by the box of ten. Equipment and handpieces have no pack, so they never grow a
 * "Pack of N" name they cannot honour.
 */
export const packLadder: Partial<Record<Category, number[]>> = {
  Restorative: [4],
  Disposables: [5, 10],
  Instruments: [3, 6],
  Endodontics: [6, 10],
  Orthodontics: [10],
  Impression: [2, 4, 10],
};

/** Distributor brands that also carry a category's commodity lines, so it reads like a market. */
export const extraBrands: Partial<Record<Category, string[]>> = {
  Disposables: ["Nitra", "Aurelia", "Sempermed", "Medicom", "Bastion", "Sempercare", "Rocko"],
  Handpieces: ["Bien-Air", "Sirona", "W&H", "Dentsply", "NSK", "Kavo"],
  Impression: ["Voco", "Cavex", "Kettenbach", "Coltene", "Zhermack", "3M"],
  Orthodontics: ["OrthoPro", "Dentaurum", "Forestadent", "G&H", "Ormco"],
  Endodontics: ["Cerkamed", "FKG", "META", "VDW", "Dentsply"],
  Equipment: ["Melag", "W&H", "Runyes", "Siger", "EMS", "Codyson", "Woodpecker"],
  Instruments: ["LM", "Medesy", "Hu-Friedy", "Karl Storz"],
};

/** A configuration axis that applies to every line in a category, where it genuinely varies. */
export const configurations: Partial<Record<Category, Variant>> = {
  Equipment: v("Voltage", ["220 V", "110 V"], "220 V"),
  Handpieces: v(
    "Connection",
    ["Midwest 4-hole", "Borden 2-hole", "KaVo MULTIflex"],
    "Midwest 4-hole",
  ),
};

export const blueprint: Record<Category, Line[]> = {
  Restorative: [
    l("Composite", "كومبوزيت", ["3M", "Ivoclar", "Kerr", "GC", "Tokuyama"], 780, 1650, 0, { variant: shade, pack: { sizes: [4], discount: 0.92 } }),
    l("Flowable Composite", "كومبوزيت سائل", ["3M", "Ivoclar", "Kerr", "Voco"], 720, 1500, 0, { variant: shade }),
    l("Bulk-fill Composite", "كومبوزيت بالكامل", ["3M", "Ivoclar", "Dentsply", "Voco"], 900, 1750, 0, { variant: shade }),
    l("Glass Ionomer Cement", "أسمنت زجاج أيونومر", ["GC", "3M", "SDI", "Shofu"], 650, 1250, 0, { variant: shade }),
    l("Resin Cement", "أسمنت راتنجي", ["3M", "Ivoclar", "Kerr", "DMG"], 850, 1600, 0, { variant: shade }),
    l("Bonding Agent", "لاصق سنّي", ["3M", "Kerr", "Dentsply", "Ivoclar"], 600, 1350, 0, { pack: { sizes: [4], discount: 0.93 } }),
    l("Etching Gel", "جل تحميض", ["Kerr", "Ivoclar", "Voco", "Ultradent"], 180, 380, 0, { pack: { sizes: [4, 10], discount: 0.9 } }),
    l("Temporary Filling", "حشو مؤقت", ["3M", "Voco", "Kerr"], 220, 480, 0),
    l("Pit & Fissure Sealant", "مانع تسوس الشقوق", ["3M", "Ivoclar", "Ultradent"], 380, 820, 0, { variant: shade }),
    l("Cavity Liner", "بطانة تجويف", ["3M", "Voco", "Dentsply"], 340, 760, 0),
    l("Bleaching Gel", "جل تبييض", ["Ultradent", "Ivoclar", "SDI"], 520, 1200, 0, { pack: { sizes: [4], discount: 0.92 } }),
    l("Core Build-up Material", "مادة بناء القلب", ["3M", "Ivoclar", "Voco"], 640, 1380, 0, { variant: shade }),
    l("Polishing Paste", "معجون تلميع", ["Shofu", "Ivoclar", "Kerr"], 260, 620, 0, { pack: { sizes: [10], discount: 0.9 } }),
    l("Amalgam Capsules", "كبسولات أملجم", ["Dentsply", "SDI", "Kerr"], 300, 720, 0, { pack: { sizes: [50], discount: 0.9 } }),
  ],
  Disposables: [
    l("Examination Gloves", "قفازات فحص", ["MediTouch", "Ansell", "Hartmann", "Sempercare"], 240, 430, 3, { variant: glove, pack: { sizes: [10], discount: 0.9 } }),
    l("Latex Gloves", "قفازات لاتكس", ["MediTouch", "Ansell", "Sempercare"], 210, 390, 3, { variant: glove, pack: { sizes: [10], discount: 0.9 } }),
    l("Surgical Masks", "كمامات جراحية", ["MediTouch", "Hartmann", "Sempercare"], 90, 190, 3, { pack: { sizes: [5], discount: 0.88 } }),
    l("Earloop Masks", "كمامات أذن", ["MediTouch", "Sempercare"], 70, 150, 3, { pack: { sizes: [10], discount: 0.85 } }),
    l("Cotton Rolls", "لفائف قطن", ["Rocko", "MediTouch", "Hartmann"], 120, 250, 3, { pack: { sizes: [5, 20], discount: 0.88 } }),
    l("Saliva Ejectors", "شفاطات لعاب", ["Rocko", "MediTouch"], 80, 170, 3, { pack: { sizes: [10], discount: 0.88 } }),
    l("Patient Bibs", "مفارش مرضى", ["MediTouch", "Rocko"], 140, 280, 3, { pack: { sizes: [5], discount: 0.9 } }),
    l("Air-Water Syringe Tips", "أطراف محقن هواء وماء", ["Rocko", "MediTouch"], 110, 230, 3, { pack: { sizes: [10], discount: 0.88 } }),
    l("Suction Tips", "أطراف شفط", ["Rocko", "MediTouch"], 95, 200, 3, { pack: { sizes: [10], discount: 0.88 } }),
    l("Dental Needles", "إبر أسنان", ["Septodont", "Terumo", "MediTouch"], 180, 340, 3, { pack: { sizes: [10], discount: 0.9 } }),
    l("Gauze Swabs", "شاش طبي", ["Rocko", "Hartmann"], 60, 140, 3, { pack: { sizes: [10, 20], discount: 0.88 } }),
    l("Impression Trays", "أطباق طبعات", ["Rocko", "MediTouch"], 220, 460, 3, { variant: tray, pack: { sizes: [6], discount: 0.9 } }),
    l("Disposable Cups", "أكواب استخدام واحد", ["Rocko", "MediTouch"], 130, 260, 3, { pack: { sizes: [10], discount: 0.88 } }),
    l("Cotton Pellets", "كرات قطن", ["Rocko", "Hartmann"], 70, 160, 3, { pack: { sizes: [10], discount: 0.88 } }),
  ],
  Instruments: [
    l("Mirror & Probe Set", "طقم مرآة ومسبار", ["Medesy", "Hu-Friedy", "LM"], 350, 720, 1, { variant: mirror }),
    l("Periodontal Probe", "مسبار لثة", ["Hu-Friedy", "LM", "Medesy"], 280, 560, 1),
    l("Sickle Scaler", "مكشطة سيكل", ["LM", "Hu-Friedy", "Medesy"], 320, 640, 1),
    l("Gracey Curette", "كيريت جريسي", ["Hu-Friedy", "Medesy", "LM"], 420, 980, 1, { variant: pattern }),
    l("Extraction Forceps", "كلابات خلع", ["Medesy", "Hu-Friedy", "LM"], 850, 1900, 1, { variant: pattern }),
    l("Root Elevator", "رافعة جذور", ["Medesy", "Hu-Friedy"], 550, 1150, 1),
    l("Suture Scissors", "مقص خيوط جراحية", ["Medesy", "LM"], 480, 950, 1),
    l("Surgical Curette", "كيريت جراحي", ["Medesy", "Hu-Friedy"], 620, 1250, 1),
    l("Composite Instrument", "أداة كومبوزيت", ["LM", "Medesy", "Hu-Friedy"], 340, 780, 1),
    l("Matrix Band Retainer", "حامل شرائح ماتريكس", ["Hu-Friedy", "LM"], 900, 1650, 1),
    l("Articulating Paper", "ورق تعليم الإطباق", ["Bausch", "Rocko"], 150, 330, 1, { pack: { sizes: [10], discount: 0.88 } }),
    l("Cotton Forceps", "ملقط قطن", ["Medesy", "LM"], 220, 450, 1),
    l("Cement Spatula", "سپاتولا أسمنت", ["LM", "Medesy"], 180, 400, 1),
    l("Wax Carver", "نحت الشمع", ["Medesy", "LM"], 160, 380, 1),
    l("Rubber Dam Clamp", "مشبك حاجز مطاطي", ["Hu-Friedy", "Medesy"], 280, 620, 1),
    l("Scalpel Handle", "مقبض مشرط", ["Medesy", "Hu-Friedy"], 190, 420, 1),
  ],
  Endodontics: [
    l("Rotary Files", "مبارد دوّارة", ["Dentsply", "VDW", "FKG", "Mani"], 550, 1500, 2, { variant: taper, pack: { sizes: [6], discount: 0.9 } }),
    l("Hand Files", "مبارد يدوية", ["Mani", "Dentsply", "VDW"], 160, 390, 2, { variant: length, pack: { sizes: [6], discount: 0.9 } }),
    l("Hedstrom Files", "مبارد هيدستروم", ["Mani", "Dentsply"], 180, 380, 2, { variant: length, pack: { sizes: [6], discount: 0.9 } }),
    l("Reciprocating File", "مبرد ترددي", ["VDW", "Dentsply"], 550, 950, 2),
    l("Shaper File", "مبرد تشكيل", ["FKG", "Dentsply"], 950, 1500, 2),
    l("Paper Points", "نقاط ورقية", ["META", "Dentsply", "Mani"], 120, 280, 2, { variant: length, pack: { sizes: [10], discount: 0.88 } }),
    l("Gutta Percha Points", "نقاط جوتا بيركا", ["META", "Dentsply"], 130, 300, 2, { variant: length, pack: { sizes: [10], discount: 0.88 } }),
    l("Sodium Hypochlorite Solution", "محلول هيبوكلوريت صوديوم", ["Cerkamed", "META"], 90, 200, 2, { pack: { sizes: [6], discount: 0.9 } }),
    l("EDTA Solution", "محلول إيدتا", ["Cerkamed", "META"], 110, 230, 2, { pack: { sizes: [6], discount: 0.9 } }),
    l("Endodontic Motor", "موتور جذور", ["Woodpecker", "VDW", "Dentsply"], 4200, 7600, 2),
    l("Apex Locator", "جهاز تحديد قمة الجذر", ["Woodpecker", "VDW"], 3800, 6900, 2),
    l("Gates Glidden Drill", "بنط جيتس جلِدن", ["Mani", "Dentsply"], 160, 340, 2, { pack: { sizes: [6], discount: 0.9 } }),
    l("Barbed Broach", "مبرد شوكي", ["Mani"], 140, 310, 2, { pack: { sizes: [6], discount: 0.9 } }),
    l("Root Canal Sealer", "سيلر قنوات الجذور", ["META", "Dentsply", "Cerkamed"], 280, 650, 2, { variant: setting }),
    l("Irrigation Syringe", "محقن غسيل", ["META", "Cerkamed"], 90, 210, 2, { pack: { sizes: [10], discount: 0.88 } }),
    l("Endodontic Organizer", "منظم أدوات جذور", ["Medesy", "META"], 350, 720, 2),
  ],
  Orthodontics: [
    l("Metal Brackets Kit", "طقم براكتات معدنية", ["Ormco", "3M Unitek", "Dentaurum"], 850, 1650, 5, { variant: slot }),
    l("Ceramic Brackets Kit", "طقم براكتات سيراميك", ["Forestadent", "American Orthodontics", "Ormco"], 1400, 2650, 5, { variant: slot }),
    l("NiTi Archwire", "سلك أرشواير نيتي", ["3M Unitek", "Ormco", "Forestadent"], 120, 280, 5, { variant: wire, pack: { sizes: [10], discount: 0.9 } }),
    l("Stainless Steel Archwire", "سلك أرشواير ستانلس", ["Ormco", "Dentaurum"], 100, 240, 5, { variant: wire, pack: { sizes: [10], discount: 0.9 } }),
    l("Ligature Ties", "أربطة ليجاتشر", ["Ormco", "American Orthodontics"], 150, 320, 5, { pack: { sizes: [10], discount: 0.88 } }),
    l("Elastomeric Chains", "سلاسل مرنة", ["Ormco", "Dentaurum"], 180, 380, 5, { pack: { sizes: [5], discount: 0.9 } }),
    l("Molar Bands", "حلقات ضروس", ["3M Unitek", "Dentaurum"], 220, 470, 5, { variant: slot, pack: { sizes: [10], discount: 0.9 } }),
    l("Bracket Positioning Gauge", "مسطرة تحديد البراكتات", ["Dentaurum", "Ormco"], 380, 740, 5),
    l("Study Model Kit", "طقم نموذج دراسة", ["OrthoPro", "Dentaurum"], 280, 560, 5),
    l("Separating Rings", "حلقات فصل", ["Dentaurum", "Ormco"], 120, 260, 5, { pack: { sizes: [10], discount: 0.88 } }),
    l("Power Chain", "باور تشين", ["American Orthodontics", "Ormco"], 190, 400, 5, { pack: { sizes: [5], discount: 0.9 } }),
    l("Retainer Wire", "سلك مثبت تقويم", ["Dentaurum", "Forestadent"], 140, 300, 5, { pack: { sizes: [10], discount: 0.9 } }),
    l("Buccal Tube", "أنبوب شدقي", ["Ormco", "3M Unitek"], 160, 360, 5, { variant: slot, pack: { sizes: [10], discount: 0.88 } }),
    l("Orthodontic Elastics", "أستيك تقويم", ["Ormco", "American Orthodontics"], 110, 250, 5, { pack: { sizes: [10, 20], discount: 0.88 } }),
  ],
  Impression: [
    l("Silicone Impression Putty", "معجون طبعات سيليكون", ["Zhermack", "3M", "DMG", "Kettenbach"], 850, 1500, 6, { variant: setting, pack: { sizes: [2], discount: 0.94 } }),
    l("Addition Silicone Light Body", "سيليكون إضافة لايت بودي", ["3M", "DMG", "Zhermack"], 700, 1300, 6, { variant: setting, pack: { sizes: [2], discount: 0.94 } }),
    l("Alginate Impression Material", "ألجينات طبعات", ["Cavex", "Zhermack", "3M"], 180, 380, 6, { pack: { sizes: [6], discount: 0.9 } }),
    l("Bite Registration Material", "مادة تسجيل الإطباق", ["Kettenbach", "DMG", "3M"], 950, 1700, 6, { variant: setting }),
    l("Digital Impression Powder", "بودرة طبعات رقمية", ["3M", "Zhermack"], 400, 780, 6, { pack: { sizes: [4], discount: 0.92 } }),
    l("Impression Trays Set", "طقم أطباق طبعات", ["Rocko", "Zhermack"], 260, 540, 6, { variant: tray }),
    l("Mixing Tips", "أطراف خلط", ["Zhermack", "3M", "DMG"], 180, 360, 6, { pack: { sizes: [10], discount: 0.88 } }),
    l("Retraction Cord", "خيط إبعاد اللثة", ["Ultradent", "Zhermack"], 320, 650, 6, { pack: { sizes: [5], discount: 0.9 } }),
  ],
  Handpieces: [
    l("High Speed Handpiece", "قبضة عالية السرعة", ["NSK", "Kavo", "Dentsply"], 2200, 4600, 7, { variant: head }),
    l("Low Speed Handpiece Set", "طقم قبضات منخفضة السرعة", ["NSK", "Kavo"], 1800, 3700, 7),
    l("Air Turbine Handpiece", "قبضة تيربين هوائية", ["Kavo", "NSK"], 2600, 5300, 7, { variant: head }),
    l("Contra-Angle Handpiece", "قبضة كونترا أنجل", ["NSK", "Kavo"], 1100, 2400, 7, { variant: head }),
    l("Straight Handpiece", "قبضة مستقيمة", ["NSK"], 900, 1900, 7),
    l("Electric Micromotor", "ميكروموتور كهربائي", ["Kavo", "NSK"], 5500, 11000, 7),
    l("Handpiece Maintenance Spray", "سبراي صيانة القبضات", ["NSK"], 180, 370, 7, { pack: { sizes: [6], discount: 0.9 } }),
    l("Turbine Cartridge", "خرطوشة تيربين", ["NSK"], 850, 1650, 7),
    l("Quick Coupling", "وصلة سريعة", ["Kavo", "NSK"], 550, 1100, 7),
    l("Handpiece Tubing", "خرطوم قبضة", ["NSK", "Kavo"], 380, 760, 7),
  ],
  Equipment: [
    l("LED Curing Light", "جهاز تصليب ضوئي", ["Woodpecker", "DentPro"], 2200, 4300, 4, { variant: colour }),
    l("Ultrasonic Scaler", "جهاز إزالة الجير بالموجات", ["Woodpecker", "EMS"], 4800, 9600, 4),
    l("Autoclave Sterilizer", "جهاز تعقيم أوتوكلاف", ["Melag", "W&H"], 18000, 38000, 4),
    l("Dental Chair Unit", "كرسي أسنان متكامل", ["Runyes", "Siger"], 28000, 62000, 4, { variant: colour }),
    l("Suction Unit", "وحدة شفط", ["Dürr", "Runyes"], 7500, 15000, 4),
    l("Air Compressor", "ضاغط هواء", ["Airtechnic", "Dürr"], 6500, 13000, 4),
    l("Intraoral Camera", "كاميرا داخل الفم", ["Woodpecker", "DentPro"], 9500, 18000, 4),
    l("Ultrasonic Cleaner", "منظف بالموجات فوق الصوتية", ["Codyson", "DentPro"], 2800, 5300, 4),
    l("Amalgamator", "خلاط أملجم", ["DentPro", "Siger"], 3200, 6100, 4),
    l("Water Distiller", "جهاز تقطير مياه", ["DentPro"], 4200, 7600, 4),
  ],
};

/** How the catalogue is shared out, so it reads like a real store rather than a uniform grid. */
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

export const specsFor = (line: Line, brand: string, variant?: string): string[] => [
  `Brand: ${brand}`,
  variant ? `${line.variant?.group}: ${variant}` : "Single unit",
  "Imported, sealed",
];
