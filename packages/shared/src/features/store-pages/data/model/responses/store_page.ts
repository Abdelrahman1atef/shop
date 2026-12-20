import type { LanguageCode, PageCopy, PageId } from "../../../../../domain/content";

export type StorePage = {
  id: PageId;
  language: LanguageCode;
  copy: PageCopy;
};
