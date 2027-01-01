import { useState } from "react";
import { ImagePicker } from "../../../../presentation/widgets/ImagePicker";
import { OptionEditor, draft, parseDraft, type Draft } from "../widgets/OptionEditor";
import { optionsFor } from "../../../../domain/options";
import { useForm } from "react-hook-form";
import {
  packSchema,
  optionGroupsSchema,
  parsePrice,
  type Product,
  type Role,
} from "../../../../domain/shop";
import { Dialog } from "../../../../presentation/widgets/AppDialog";
import { useLocale } from "@shop/core/i18n";
import type { Category } from "@shop/shared/domain/shop";
import { useShop } from "../../../../state/use_shop";
import type { PhotoSet } from "@shop/core/validation/image";

type Fields = {
  offer: boolean;
  offerPrice: string;
  packOffer: boolean;
  packOfferPrice: string;
  packs: boolean;
  size: number;
  packPrice: string;
  name: string;
  brand: string;
  category: Product["category"];
  price: string;
  stock: number;
  image: Product["image"];
  photos?: PhotoSet;
  ar: string;
};
export function ProductEditorView({
  pricing = false,
  packageMode = false,
  product: p,
  role,
  close,
  onCreated,
}: {
  pricing?: boolean;
  /** A package: the same form, opened on a new record with the pack fields already on. */
  packageMode?: boolean;
  product?: Product;
  role: Role;
  close: () => void;
  onCreated: () => void;
}) {
  const { t, label, money } = useLocale();
  const { shop, send } = useShop();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Fields>({
    defaultValues: {
      offer: !!p?.original,
      offerPrice: p?.original ? String(p.price / 100) : "",
      packOffer: !!p?.pack?.original,
      packOfferPrice: p?.pack?.original ? String(p.pack.price / 100) : "",
      packs: p ? !!p.pack : packageMode,
      size: p?.pack?.size ?? 10,
      packPrice: p?.pack ? String((p.pack.original ?? p.pack.price) / 100) : "",
      name: p?.name,
      brand: p?.brand,
      ar: p?.ar ?? "",
      category: p?.category ?? shop.categories[0].id,
      stock: p?.stock ?? 1,
      price: p ? String((p.original ?? p.price) / 100) : "",
      image: p?.image ?? 0,
      photos: p?.photos,
    },
  });
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<
    Partial<Record<Product["category"], Draft[]>>
  >({});
  const category = watch("category");
  const selected =
    shop.categories.find((c) => c.id === category) ?? shop.categories[0];
  const template = selected.template;
  const name = watch("name") ?? "";
  const rows =
    drafts[category] ??
    optionsFor({
      // The editor's template list is the shop's own eight names; a product the API supplied
      // carries its category id, which is not one of them, and falls back to the same editor.
      category: template as Category,
      name,
      optionGroups: p?.category === category ? optionsFor(p) : undefined,
    }).map((g) => draft(g, template as Category));
  const groups = optionGroupsSchema.safeParse(rows.map(parseDraft));
  const packs = watch("packs");
  const packValid =
    !packs ||
    packSchema.safeParse({
      size: watch("size"),
      price: parsePrice(watch("packPrice")),
    }).success;
  const single = watch("offer");
  const bulk = packs && watch("packOffer");
  const regular = parsePrice(watch("price"));
  const sale = parsePrice(watch("offerPrice"));
  const packRegular = parsePrice(watch("packPrice"));
  const packSale = parsePrice(watch("packOfferPrice"));
  const offersValid =
    (!single || (sale > 0 && sale < regular)) &&
    (!bulk || (packSale > 0 && packSale < packRegular));
  // A listing is created with a real photo. An existing listing keeps whatever it has until the
  // seller replaces it, so editing a price never demands a new upload.
  const photo = watch("image");
  const missingPhoto = !p && typeof photo !== "string";
  const needsReview = role === "supplier" && shop.settings.review;
  const paused = role === "supplier" && !shop.settings.submissions;
  const locked =
    role === "supplier" && p?.status === "Pending" && !shop.settings.review;
  const submit = handleSubmit((fields) => {
    if (
      !groups.success ||
      busy ||
      locked ||
      paused ||
      !offersValid ||
      !packValid ||
      missingPhoto
    )
      return;
    const price = single ? sale : regular;
    const pack = packs
      ? {
          size: fields.size,
          price: bulk ? packSale : packRegular,
          original: bulk ? packRegular : undefined,
        }
      : undefined;
    const data = {
      ...(pricing && p
        ? { ...p, stock: fields.stock }
        : {
            name: fields.name,
            ar: fields.ar.trim() || undefined,
            category: fields.category,
            brand: fields.brand,
            image: fields.image,
            photos: fields.photos,
            stock: fields.stock,
            optionGroups: groups.data,
          }),
      pack,
      price,
      original: single ? regular : undefined,
    };
    if (
      send(
        { type: "save", data, existing: p, role },
        needsReview ? "Submitted for review" : "Product saved",
      )
    ) {
      if (!p) onCreated();
      close();
    }
  });
  return (
    <Dialog
      title={t(
        packageMode
          ? "New package"
          : pricing
            ? "Packages & offers"
            : p
              ? "Edit product"
              : "Add product",
      )}
      close={close}
    >
      <form
        className={pricing ? "stack editor pricing-editor" : "stack editor"}
        noValidate
        onSubmit={submit}
      >
        {p?.note && <p className="warning">{t(p.note)}</p>}
        <div className="editor-fields stack">
          {pricing && p ? (
            <h3>
              <bdi>{label(p)}</bdi>
            </h3>
          ) : (
            <>
              <div className="pair">
                <label>
                  {t("Product name")}
                  <input
                    {...register("name", {
                      required: true,
                      validate: (v) => !!v.trim(),
                    })}
                    maxLength={100}
                    aria-invalid={!!errors.name}
                  />
                </label>
                <label>
                  {t("Arabic name (optional)")}
                  <input {...register("ar")} maxLength={100} dir="rtl" />
                </label>
              </div>
              <div className="pair">
                <label>
                  {t("Brand")}
                  <input
                    {...register("brand", {
                      required: true,
                      validate: (v) => !!v.trim(),
                    })}
                    maxLength={100}
                    aria-invalid={!!errors.brand}
                  />
                </label>
                <label>
                  {t("Category")}
                  <select {...register("category")}>
                    {shop.categories.map((c) => (
                      <option value={c.id} key={c.id}>
                        {label(c)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
          <div className="pair">
            <label>
              {t("Price (EGP)")}
              <input
                inputMode="decimal"
                placeholder={t("0.00")}
                {...register("price", { validate: (v) => parsePrice(v) > 0 })}
                aria-invalid={!!errors.price}
              />
            </label>
            <label>
              {t("Stock")}
              <input
                type="number"
                {...register("stock", {
                  valueAsNumber: true,
                  validate: (v) => Number.isInteger(v) && v >= 0 && v <= 9999,
                })}
                aria-invalid={!!errors.stock}
              />
            </label>
          </div>
          <div className="package-settings stack">
            <label className="inline">
              <input type="checkbox" {...register("offer")} />
              {t("Single unit offer")}
            </label>
            {single && (
              <>
                <label>
                  {t("Offer price (EGP)")}
                  <input
                    inputMode="decimal"
                    placeholder={t("0.00")}
                    {...register("offerPrice")}
                  />
                </label>
                {sale > 0 && sale < regular && (
                  <strong className="price-saving">
                    {t("Save")} {money(regular - sale)} ·{" "}
                    <bdi>{Math.round((1 - sale / regular) * 100)}%</bdi>
                  </strong>
                )}
              </>
            )}
          </div>
          <div className="package-settings stack">
            <label className="inline">
              <input type="checkbox" {...register("packs")} />
              {t("Also sell in packs")}
            </label>
            {packs && (
              <>
                <small>
                  {t(
                    "Stock counts individual sales units. For gloves, one unit can be a box of 100.",
                  )}
                </small>
                <div className="pair">
                  <label>
                    {t("Units per pack")}
                    <input
                      type="number"
                      min={2}
                      max={9999}
                      {...register("size", { valueAsNumber: true })}
                    />
                  </label>
                  <label>
                    {t("Pack price (EGP)")}
                    <input
                      inputMode="decimal"
                      {...register("packPrice")}
                      placeholder={t("0.00")}
                    />
                  </label>
                </div>
                <label className="inline">
                  <input type="checkbox" {...register("packOffer")} />
                  {t("Package offer")}
                </label>
                {bulk && (
                  <>
                    <label>
                      {t("Pack offer price (EGP)")}
                      <input
                        inputMode="decimal"
                        placeholder={t("0.00")}
                        {...register("packOfferPrice")}
                      />
                    </label>
                    {packSale > 0 && packSale < packRegular && (
                      <strong className="price-saving">
                        {t("Save")} {money(packRegular - packSale)} ·{" "}
                        <bdi>
                          {Math.round((1 - packSale / packRegular) * 100)}%
                        </bdi>
                      </strong>
                    )}
                  </>
                )}
                {packValid ? (
                  <small>
                    {t("Full packs available")} ·{" "}
                    {Math.floor((watch("stock") || 0) / watch("size"))}
                  </small>
                ) : (
                  <small className="warning">
                    {t(
                      "Use 2 to 9999 units and a positive pack price with up to two decimals.",
                    )}
                  </small>
                )}
              </>
            )}
          </div>
          {!offersValid && (
            <p className="warning" role="alert">
              {t("Offer prices must be positive and below the regular price.")}
            </p>
          )}
          {missingPhoto && (
            <p className="warning" role="alert">
              {t("Add a photo for this product before publishing it.")}
            </p>
          )}
          {!pricing && (
            <OptionEditor
              category={template as Category}
              categoryName={label(selected)}
              rows={rows}
              onChange={(rows) => setDrafts({ ...drafts, [category]: rows })}
              invalid={!groups.success}
            />
          )}
        </div>
        {!pricing && (
          <ImagePicker
            image={photo}
            photos={watch("photos")}
            choose={(value, photos) => {
              setValue("image", value, { shouldDirty: true });
              setValue("photos", photos, { shouldDirty: true });
            }}
            busy={busy}
            setBusy={setBusy}
          />
        )}
        <div className="editor-actions stack">
          {Object.keys(errors).length > 0 && (
            <p className="warning" role="alert">
              {t(
                "Enter a name, brand, positive price with up to two decimals and stock from 0 to 9999.",
              )}
            </p>
          )}
          {paused || locked ? (
            <p className="warning">
              {t(
                locked
                  ? "A change is already waiting for review."
                  : "Supplier submissions are paused.",
              )}
            </p>
          ) : (
            needsReview && (
              <small>
                {t("Products stay off the storefront until approved.")}
              </small>
            )
          )}
          <button
            className="primary"
            disabled={
              paused ||
              locked ||
              busy ||
              !offersValid ||
              !packValid ||
              !groups.success ||
              missingPhoto ||
              isSubmitting
            }
          >
            {t(
              needsReview
                ? "Submit for review"
                : p
                  ? "Save changes"
                  : packageMode
                    ? "Publish package"
                    : "Publish product",
            )}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
