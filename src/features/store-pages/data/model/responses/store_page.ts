import type { LanguageCode, PageCopy, PageId } from "../../../../../shared/domain/content";

export type StorePage = {
  id: PageId;
  language: LanguageCode;
  copy: PageCopy;
};
