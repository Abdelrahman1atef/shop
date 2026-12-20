import { z } from "zod";

export const pageNames = {
  about: "About us",
  privacy: "Privacy policy",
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
  id === "about" || id === "privacy";
export const bannerSchema = copySchema.extend({
  title: z.string().trim().min(1).max(35),
  intro: z.string().trim().min(1).max(35),
  body: z.string().trim().min(1).max(140),
});
export const bannerCopy = z.object({ en: bannerSchema, ar: bannerSchema });
export const pagesSchema = z
  .object({
    about: localized,
    privacy: localized,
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
  return `${import.meta.env.BASE_URL}${id.startsWith("banner-") ? "hero" : id}.png`;
}
export const accents = ["Ocean", "Teal", "Iris"] as const;
export type Accent = (typeof accents)[number];
