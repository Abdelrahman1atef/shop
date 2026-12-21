import { z } from "zod";

export const pageNames = {
  about: "About us",
  privacy: "Privacy policy",
  returns: "Return policy",
  delivery: "Delivery time",
} as const;
export type PageId = keyof typeof pageNames;
export const pageIds = Object.keys(pageNames) as PageId[];
export const languages = ["en", "ar"] as const;
export type LanguageCode = (typeof languages)[number];
export const copySchema = z.object({
  title: z.string().trim().min(1).max(100),
  intro: z.string().trim().min(1).max(300),
  body: z.string().trim().min(1).max(6000),
});
export type PageCopy = z.infer<typeof copySchema>;
const localized = z.object({ en: copySchema, ar: copySchema });
export const bannerIds = ["hero", "endo", "gloves"] as const;
export const contentIds = [...pageIds, ...bannerIds];
export const customBannerId = z.templateLiteral(["banner-", z.string().uuid()]);
export const bannerId = z.union([z.enum(bannerIds), customBannerId]);
export const contentId = z.union([z.enum(contentIds), customBannerId]);
export type ContentId = z.infer<typeof contentId>;
export const contentNames = {
  ...pageNames,
  hero: "Main banner",
  endo: "Endodontics banner",
  gloves: "Disposables banner",
} as const;
export const isPage = (id: ContentId): id is PageId =>
  (pageIds as string[]).includes(id);
export const bannerSchema = copySchema.extend({
  title: z.string().trim().min(1).max(35),
  intro: z.string().trim().min(1).max(35),
  body: z.string().trim().min(1).max(140),
});
export const bannerCopy = z.object({ en: bannerSchema, ar: bannerSchema });
/**
 * The two store policies a shopper is told about before they buy. They are pages like the others:
 * the admin writes them in both languages, and the storefront footer links to them.
 */
export function defaultPolicyPages() {
  return {
    returns: {
      en: {
        title: "Return policy",
        intro:
          "Unused items in their original packaging can go back to the supplier within the return window shown on your order.",
        body: "Open the order you want to return from your orders page. Each supplier ships and handles its own items, so a return is raised per shipment, against the exact item you bought.\n\nThe return window is set by the supplier and shown on the order; it starts the day the shipment is delivered. Most suppliers allow 14 days.\n\nSealed sterile items, opened consumables, custom-made items and anything marked as final sale cannot be returned unless it arrived damaged or is not what you ordered.\n\nOnce the supplier receives the item and checks it, the refund goes back the way you paid. Delivery fees come back only when the item was damaged, missing or wrong.\n\nQuestions about a return? Open the order and reply to the supplier from there.",
      },
      ar: {
        title: "سياسة الاسترجاع",
        intro:
          "يمكن إرجاع المنتجات غير المستخدمة بغلافها الأصلي إلى المورّد خلال مدة الاسترجاع الموضحة في طلبك.",
        body: "افتح الطلب الذي تريد إرجاعه من صفحة طلباتك. كل مورّد يشحن منتجاته ويتابعها بنفسه، لذلك يُرفع طلب الإرجاع لكل شحنة على حدة ومرتبطًا بالمنتج الذي اشتريته بالضبط.\n\nمدة الاسترجاع يحددها المورّد وتظهر في الطلب، وتبدأ من يوم تسليم الشحنة. معظم الموردين يمنحون ١٤ يومًا.\n\nلا يمكن إرجاع المنتجات المعقمة المغلقة والمستهلكات المفتوحة والمنتجات المصنوعة حسب الطلب وأي منتج مكتوب عليه أنه غير قابل للإرجاع، إلا إذا وصل تالفًا أو كان مختلفًا عما طلبته.\n\nبعد استلام المورّد للمنتج وفحصه يُعاد المبلغ بنفس طريقة الدفع. تُعاد رسوم التوصيل فقط إذا كان المنتج تالفًا أو ناقصًا أو مختلفًا.\n\nلأي استفسار عن الإرجاع، افتح الطلب وتواصل مع المورّد من هناك.",
      },
    },
    delivery: {
      en: {
        title: "Delivery time",
        intro:
          "Orders are prepared within one working day, then delivered by zone. The fee for your zone is shown at checkout before you confirm.",
        body: "Cairo and Giza: 1 to 2 working days.\nAlexandria: 2 to 3 working days.\nOther governorates: 3 to 5 working days.\n\nAn order that includes items from more than one supplier arrives as separate shipments, each with its own timeline and its own delivery fee. You can follow each shipment from your orders page.\n\nDelivery fees are set per zone by the store. Zones and their fees are listed at checkout once you pick your city or district.",
      },
      ar: {
        title: "مدة التوصيل",
        intro:
          "تُجهَّز الطلبات خلال يوم عمل واحد ثم تُسلَّم حسب المنطقة. تظهر رسوم منطقتك في صفحة إتمام الطلب قبل التأكيد.",
        body: "القاهرة والجيزة: من يوم إلى يومَي عمل.\nالإسكندرية: من يومين إلى ثلاثة أيام عمل.\nباقي المحافظات: من ثلاثة إلى خمسة أيام عمل.\n\nالطلب الذي يحتوي منتجات من أكثر من مورّد يصل في شحنات منفصلة، لكل شحنة موعدها ورسوم توصيلها. يمكنك متابعة كل شحنة من صفحة طلباتك.\n\nرسوم التوصيل يحددها المتجر لكل منطقة، وتظهر المناطق ورسومها في صفحة إتمام الطلب بعد اختيار المدينة أو المنطقة.",
      },
    },
  } as const;
}

export const pagesSchema = z
  .object({
    about: localized,
    privacy: localized,
    returns: localized.default(() => defaultPolicyPages().returns),
    delivery: localized.default(() => defaultPolicyPages().delivery),
    hero: bannerCopy,
    endo: bannerCopy,
    gloves: bannerCopy,
  })
  .catchall(bannerCopy);
export function contentLabel(
  page: ContentId,
  pages: z.infer<typeof pagesSchema>,
  language: LanguageCode,
) {
  return Object.hasOwn(contentNames, page)
    ? contentNames[page as keyof typeof contentNames]
    : pages[page][language].title;
}
export function bannerArt(id: ContentId) {
  return `${import.meta.env.BASE_URL}${id.startsWith("banner-") ? "hero" : id}.webp`;
}
export const accents = ["Ocean", "Teal", "Iris"] as const;
export type Accent = (typeof accents)[number];
