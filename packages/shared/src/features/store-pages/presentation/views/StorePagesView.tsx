import { useState } from "react";
import { useForm } from "react-hook-form";
import { NewBanner, BannerControls } from "../sections/BannerControlsSection";
import { Plus, ArrowUpRight, Eye, PenLine } from "lucide-react";
import {
  pageIds,
  copySchema,
  languages,
  bannerArt,
  contentLabel,
  isPage,
  bannerSchema,
  type LanguageCode,
  type PageCopy,
  type ContentId,
} from "../../../../domain/content";
import type { Role } from "../../../../domain/shop";
import { PageArticle } from "../widgets/PageArticle";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import { supplierSession } from "../../../../state/supplier_session";
import { StatePanel } from "@shop/core/ui";
import "../styles/content.css";

function ContentForm({
  page,
  language,
  role,
}: {
  role: Role;
  page: ContentId;
  language: LanguageCode;
}) {
  const { shop, send, clear } = useShop();
  const { t } = useLocale();
  const article = isPage(page);
  const schema = article ? copySchema : bannerSchema;
  const paused = role === "supplier" && !shop.settings.submissions;
  const needsReview = role === "supplier" && shop.settings.review;
  const pending =
    role === "supplier" &&
    shop.proposals.some(
      (p) =>
        !p.rejection &&
        p.change.type === "page" &&
        p.change.page === page &&
        p.change.language === language,
    );
  const saved = shop.pages[page][language];
  const {
    register,
    watch,
    handleSubmit,
    reset,
    formState: { isDirty, defaultValues, isSubmitting },
  } = useForm<PageCopy>({ defaultValues: saved });
  const [preview, setPreview] = useState(false);
  const draft = watch();
  const previous = defaultValues as PageCopy;
  const stale =
    previous.title !== saved.title ||
    previous.intro !== saved.intro ||
    previous.body !== saved.body;
  const valid = schema.safeParse(draft);
  const submit = handleSubmit((values) => {
    const result = schema.safeParse(values);
    if (!result.success || stale || !isDirty || paused || pending) return;
    const copy = result.data;
    if (
      send(
        {
          type: "page",
          role,
          requestId: needsReview ? crypto.randomUUID() : undefined,
          supplier: role === "supplier" ? supplierSession() : undefined,
          page,
          language,
          previous,
          copy,
        },
        needsReview ? "Submitted for review" : "Page published",
      )
    )
      reset(needsReview ? saved : copy);
  });
  return (
    <form className="stack copy-form" onSubmit={submit}>
      <div className="between">
        <strong>
          {t(contentLabel(page, shop.pages, language))} ·{" "}
          {language === "ar" ? "العربية" : "English"}
        </strong>
        <button
          type="button"
          className="text-link"
          onClick={() => setPreview(!preview)}
        >
          {preview ? <PenLine size={16} /> : <Eye size={16} />}
          {t(preview ? "Edit" : "Preview")}
        </button>
      </div>
      {preview ? (
        article ? (
          <PageArticle page={page} language={language} copy={draft} preview />
        ) : (
          <div
            className="banner-preview"
            lang={language}
            dir={language === "ar" ? "rtl" : "ltr"}
          >
            <img
              alt=""
              src={
                shop.banners.find((b) => b.id === page)?.image ??
                bannerArt(page)
              }
            />
            <h3>
              {draft.title}
              <br />
              {draft.intro}
            </h3>
            <p>{draft.body}</p>
          </div>
        )
      ) : (
        (["title", "intro", "body"] as const).map((field) => {
          const attrs = {
            ...register(field),
            lang: language,
            dir: language === "ar" ? "rtl" : "ltr",
            "aria-invalid": !draft[field].trim(),
          };
          return (
            <label key={field} className="stack">
              {t(
                {
                  title: article ? "Page title" : "Headline",
                  intro: article ? "Introduction" : "Second line",
                  body: article ? "Page content" : "Banner description",
                }[field],
              )}
              {field === "title" || (!article && field === "intro") ? (
                <input {...attrs} maxLength={article ? 100 : 35} />
              ) : (
                <textarea
                  {...attrs}
                  rows={!article || field === "intro" ? 3 : 10}
                  maxLength={!article ? 140 : field === "intro" ? 300 : 6000}
                />
              )}
            </label>
          );
        })
      )}
      {!valid.success && (
        <p role="alert" className="warning">
          {t("Complete all page fields.")}
        </p>
      )}
      {stale && (
        <p role="alert" className="warning">
          {t("This page changed. Reload the saved text to continue.")}
        </p>
      )}
      <div className="between copy-actions">
        <button
          className="text-link"
          type="button"
          disabled={!isDirty && !stale}
          onClick={() => {
            reset(saved);
            clear();
          }}
        >
          {t(stale ? "Reload saved text" : "Discard changes")}
        </button>
        <button
          className="primary"
          disabled={
            paused ||
            pending ||
            stale ||
            !isDirty ||
            isSubmitting ||
            !valid.success
          }
        >
          {t(
            pending
              ? "Pending review"
              : needsReview
                ? "Submit for review"
                : "Publish changes",
          )}
        </button>
      </div>
    </form>
  );
}
export function StorePagesView({
  role,
  banners = false,
}: {
  role: Role;
  banners?: boolean;
}) {
  const { shop } = useShop();
  const sections: readonly ContentId[] = banners
    ? shop.banners.map((b) => b.id)
    : role === "admin"
      ? pageIds
      : [...pageIds, ...shop.banners.map((b) => b.id)];
  const [creating, create] = useState(false);
  const { t, rtl, number } = useLocale();
  const [selected, choose] = useState<ContentId>(sections[0]);
  const page = sections.includes(selected) ? selected : sections[0];
  const [language, select] = useState<LanguageCode>(rtl ? "ar" : "en");
  // An empty banner list used to reach ContentForm with no page and throw, because nothing
  // guards the tab that is selected by default.
  if (!sections.length) {
    return (
      <div className="panel stack content-panel">
        <StatePanel
          tone="empty"
          title={t("No banners yet.")}
          detail={t("Add a banner and it appears on the storefront homepage.")}
          action={{ label: t("Add banner"), onClick: () => create(true) }}
        />
        {creating && (
          <NewBanner
            close={() => create(false)}
            created={(id) => {
              choose(id);
              create(false);
            }}
          />
        )}
      </div>
    );
  }
  return (
    <div className="panel stack content-panel">
      {banners && role === "admin" && (
        <div className="between">
          <strong>
            {t("On homepage")} · {number(shop.banners.filter((b) => b.visible).length)}{" "}
            / {number(shop.banners.length)}
          </strong>
          <button className="primary" onClick={() => create(true)}>
            <Plus size={17} />
            {t("Add banner")}
          </button>
        </div>
      )}
      {creating && (
        <NewBanner
          close={() => create(false)}
          created={(id) => {
            choose(id);
            create(false);
          }}
        />
      )}
      <div className="between">
        <div className="order-filters inline">
          {sections.map((id) => (
            <button
              key={id}
              aria-pressed={page === id}
              onClick={() => choose(id)}
            >
              {t(contentLabel(id, shop.pages, language))}
            </button>
          ))}
        </div>
        {(isPage(page) ||
          shop.banners.some((b) => b.id === page && b.visible)) && (
          <a
            className="text-link"
            href={
              "/?lang=" +
              language +
              (isPage(page) ? "#/" + page : "&banner=" + page)
            }
            target="_blank"
            rel="noreferrer"
          >
            {t("View page")}
            <ArrowUpRight size={16} className="direction" />
          </a>
        )}
      </div>
      {banners &&
        role === "admin" &&
        shop.banners.map((b, i) => (
          <div hidden={page !== b.id} key={b.id}>
            <BannerControls banner={b} index={i} />
          </div>
        ))}
      <div className="order-filters inline">
        {languages.map((lang) => (
          <button
            key={lang}
            lang={lang}
            aria-label={t(lang === "ar" ? "Arabic content" : "English content")}
            aria-pressed={language === lang}
            onClick={() => select(lang)}
          >
            {lang === "ar" ? "العربية" : "English"}
          </button>
        ))}
      </div>
      {sections.flatMap((id) =>
        languages.map((lang) => (
          <div key={id + lang} hidden={page !== id || lang !== language}>
            <ContentForm role={role} page={id} language={lang} />
          </div>
        )),
      )}
    </div>
  );
}
