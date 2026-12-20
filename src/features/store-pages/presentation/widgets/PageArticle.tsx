import { ShieldCheck, Store } from "lucide-react";
import type { LanguageCode, PageCopy, PageId } from "../../../../shared/domain/content";

export function PageArticle({
  page,
  copy,
  language,
  preview = false,
}: {
  page: PageId;
  copy: PageCopy;
  language: LanguageCode;
  preview?: boolean;
}) {
  const Icon = page === "about" ? Store : ShieldCheck;
  const Heading = preview ? "h3" : "h1";
  return (
    <article
      className="page-article"
      lang={language}
      dir={language === "ar" ? "rtl" : "ltr"}
    >
      <div className="page-intro">
        <Icon size={32} aria-hidden />
        <Heading>{copy.title}</Heading>
        <p>{copy.intro}</p>
      </div>
      <div className="page-body">
        {copy.body.split(/\n\s*\n/).map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}
