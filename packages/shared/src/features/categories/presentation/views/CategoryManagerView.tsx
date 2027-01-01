import { useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowUp, ArrowDown, PenLine, Plus, Search } from "lucide-react";
import {
  categories,
  categorySchema,
  type CatalogCategory,
  type Category,
  type Role,
} from "../../../../domain/shop";
import { templates } from "../../../../domain/options";
import { useShop, useShopReload } from "../../../../state/use_shop";
import { useLocale } from "@shop/core/i18n";
import { Photo, SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { ScreenState } from "../../../../presentation/widgets/ScreenState";
import { useCategoriesScreen } from "../../state/use_categories_screen";
import { supplierSession } from "../../../../state/supplier_session";
import { Dialog } from "../../../../presentation/widgets/AppDialog";
import { ImagePicker } from "../../../../presentation/widgets/ImagePicker";
import "../styles/categories.css";

function CategoryEditor({
  role,
  item,
  close,
}: {
  role: Role;
  item: CatalogCategory;
  close: () => void;
}) {
  const { shop, send } = useShop();
  const { t } = useLocale();
  const {
    watch,
    handleSubmit,
    register,
    setValue,
    formState: { isSubmitting, isDirty },
  } = useForm<CatalogCategory>({ defaultValues: item });
  const [busy, setBusy] = useState(false);
  const draft = watch();
  const review = role === "supplier" && shop.settings.review;
  const paused = role === "supplier" && !shop.settings.submissions;
  const valid = categorySchema.safeParse(draft);
  // A new category is created with the photo the person uploaded, not with a sample image.
  const missingImage = item.version === 0 && typeof draft.image !== "string";
  const submit = handleSubmit((values) => {
    if (paused || busy || !valid.success || missingImage) return;
    if (
      send(
        {
          type: "category",
          role,
          item: values,
          requestId: review ? crypto.randomUUID() : undefined,
          supplier: role === "supplier" ? supplierSession() : undefined,
        },
        review ? "Submitted for review" : "Category saved",
      )
    )
      close();
  });
  return (
    <Dialog
      title={t(item.version ? "Edit category" : "Add category")}
      close={close}
    >
      <form className="category-editor stack" onSubmit={submit}>
        <div className="pair">
          <label>
            {t("English name")}
            <input {...register("name")} dir="ltr" required maxLength={45} />
          </label>
          <label>
            {t("Arabic name")}
            <input
              {...register("ar")}
              dir="rtl"
              lang="ar"
              required
              maxLength={45}
            />
          </label>
        </div>
        <label>
          {t("Product option template")}
          <select {...register("template")}>
            {categories.map((id) => (
              <option key={id} value={id}>
                {t(id)}
              </option>
            ))}
          </select>
        </label>
        <div className="template-example">
          <div className="inline">
            {(templates[draft.template as Category] ?? []).map((group) => (
              <span className="pill" key={group.name}>
                {t(group.name)}
              </span>
            ))}
          </div>
          <small>
            {t(
              "These choices appear in the product editor. Existing product options stay the same.",
            )}
          </small>
        </div>
        <ImagePicker
          title="Category image"
          image={draft.image}
          photos={draft.photos}
          busy={busy}
          setBusy={setBusy}
          choose={(image, photos) => {
            setValue("image", image, { shouldDirty: true });
            setValue("photos", photos, { shouldDirty: true });
          }}
        />
        <div>
          <label className="inline">
            <input type="checkbox" {...register("listed")} />
            {t("Show in category navigation")}
          </label>
          <small>
            {t("Products remain available in search and Shop all.")}
          </small>
        </div>
        {missingImage && (
          <p className="warning" role="alert">
            {t("Upload an image for this category before saving it.")}
          </p>
        )}
        <button
          className="primary"
          disabled={
            paused ||
            busy ||
            !valid.success ||
            missingImage ||
            !isDirty ||
            isSubmitting
          }
        >
          {t(review ? "Submit for review" : "Save category")}
        </button>
      </form>
    </Dialog>
  );
}

export function CategoryManagerView({ role }: { role: Role }) {
  const { shop, send, clear, error } = useShop();
  const reload = useShopReload();
  const screen = useCategoriesScreen();
  const { t, label, number } = useLocale();
  const [editing, edit] = useState<CatalogCategory | null>(null);
  const [query, search] = useState("");
  const paused = role === "supplier" && !shop.settings.submissions;
  const rows = screen.status === "success" ? screen.categories : [];
  const visible = rows.filter((c) =>
    [c.name, c.ar].join(" ").toLowerCase().includes(query.trim().toLowerCase()),
  );
  // A search that matches nothing is not an empty catalogue.
  const empty = query.trim()
    ? {
        title: t("No categories match your search."),
        action: { label: t("Clear search"), onClick: () => search("") },
      }
    : {
        title: t("No categories yet."),
        detail: t(
          "Categories you add appear here and in the storefront navigation.",
        ),
      };
  return (
    <>
      <div className="between tools category-tools">
        <label className="inline">
          <Search size={18} />
          <input
            type="search"
            aria-label={t("Search categories")}
            placeholder={t("Search categories")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <button
          className="primary"
          disabled={paused}
          onClick={() =>
            edit({
              id: `cat-${crypto.randomUUID()}`,
              name: "",
              ar: "",
              image: 0,
              template: categories[0],
              listed: true,
              version: 0,
            })
          }
        >
          <Plus size={17} />
          {t("Add category")}
        </button>
      </div>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading categories…")}>
            <SkeletonCards count={4} height={180} />
          </SkeletonGroup>
        }
        empty={!visible.length ? empty : undefined}
        errorTitle={t("We could not load the categories.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
        <div className="category-grid">
          {visible.map((c) => {
            const index = rows.indexOf(c);
            const pending = shop.proposals.some(
              (p) =>
                !p.rejection &&
                p.change.type === "category" &&
                p.change.item.id === c.id,
            );
            const count = shop.products.filter(
              (p) =>
                p.category === c.id && (role === "admin" || p.owner === role),
            ).length;
            return (
              <article className="panel category-card" key={c.id}>
                <div className="inline">
                  <Photo image={c.image} />
                  <div>
                    {/* One name, in the language the screen is being read in. The other
                        language belongs in the editor, not under the name as a subtitle: an
                        Arabic card does not carry a Latin line beneath it. */}
                    <h3>
                      <bdi>{label(c)}</bdi>
                    </h3>
                  </div>
                </div>
                <div className="between">
                  <span
                    className={"pill " + (c.listed ? "Published" : "Hidden")}
                  >
                    {t(c.listed ? "In navigation" : "Hidden")}
                  </span>
                  <small>
                    {t(role === "admin" ? "Products" : "My products")} · {number(count)}
                  </small>
                </div>
                <div className="inline category-presets">
                  {(templates[c.template as Category] ?? []).map((g) => (
                    <span key={g.name}>{t(g.name)}</span>
                  ))}
                </div>
                <div className="between category-actions">
                  <button
                    className="text-link"
                    disabled={paused || (role === "supplier" && pending)}
                    onClick={() => edit(c)}
                  >
                    <PenLine size={16} />
                    {t(
                      pending && role === "supplier"
                        ? "Pending review"
                        : "Edit",
                    )}
                  </button>
                  {role === "admin" && (
                    <div className="inline">
                      {([-1, 1] as const).map((step) => {
                        const Icon = step === -1 ? ArrowUp : ArrowDown;
                        const title = t(
                          step === -1 ? "Move earlier" : "Move later",
                        );
                        return (
                          <button
                            className="icon"
                            key={step}
                            aria-label={title + " " + label(c)}
                            title={title}
                            disabled={
                              !!query.trim() ||
                              index + step < 0 ||
                              index + step >= rows.length
                            }
                            onClick={() =>
                              send({
                                type: "moveCategory",
                                role,
                                id: c.id,
                                step,
                              })
                            }
                          >
                            <Icon size={17} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </ScreenState>
      {editing && (
        <CategoryEditor
          item={editing}
          role={role}
          close={() => {
            edit(null);
            if (error) clear();
          }}
        />
      )}
    </>
  );
}
