import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useLocale } from "@shop/core/i18n";
import { Dialog } from "../../../../presentation/widgets/AppDialog";
import { ImagePicker } from "../../../../presentation/widgets/ImagePicker";
import { useShop } from "../../../../state/use_shop";
import type { Bundle } from "../../../../domain/bundles";
import { offerStatuses } from "../../../../domain/offers";
import { activeSupplierId } from "../../../../domain/suppliers";
import type { Role, Shop } from "../../../../domain/shop";
import { parsePrice } from "../../../../domain/shop";
import type { PhotoSet } from "@shop/core/validation/image";

type Component = { offerId: string; quantity: number };

/** Every published offer a bundle can be built from, with the product it belongs to. */
function offerChoices(shop: Shop, supplier: string) {
  const rows: { id: string; label: string; price: number }[] = [];
  for (const product of shop.products) {
    for (const offer of product.offers ?? []) {
      if (offer.supplier !== supplier) continue;
      if (offer.status !== "Published") continue;
      rows.push({
        id: offer.id,
        // The product name leads: a select cannot wrap, so the part that must survive the clip
        // is the name, not the SKU.
        label: product.name,
        price: offer.price,
      });
    }
  }
  return rows;
}

/**
 * Writes one bundle: its name in both languages, its price, its status, its picture, the academic
 * year when it is a student set, and the offers it is made of. A supplier writes only its own; the
 * admin picks the seller.
 */
export function BundleEditorView({
  bundle,
  role,
  close,
}: {
  bundle?: Bundle;
  role: Role;
  close: () => void;
}) {
  const { shop, send } = useShop();
  const { t, money, number } = useLocale();
  const [name, setName] = useState(bundle?.name ?? "");
  const [ar, setAr] = useState(bundle?.ar ?? "");
  const [supplier, setSupplier] = useState(
    bundle?.supplier ?? (role === "supplier" ? activeSupplierId : shop.suppliers?.[0]?.id ?? ""),
  );
  const [price, setPrice] = useState(
    bundle ? String(bundle.price / 100) : "",
  );
  const [status, setStatus] = useState<Bundle["status"]>(bundle?.status ?? "Published");
  const [year, setYear] = useState(bundle?.year ? String(bundle.year) : "");
  const [image, setImage] = useState<Bundle["image"]>(bundle?.image ?? 0);
  const [photos, setPhotos] = useState<PhotoSet | undefined>(bundle?.photos);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Component[]>(bundle?.components ?? []);
  const choices = offerChoices(shop, supplier);
  const parts = rows.reduce((sum, row) => {
    const offer = choices.find((choice) => choice.id === row.offerId);
    return sum + (offer?.price ?? 0) * row.quantity;
  }, 0);
  const save = () => {
    const payload: Bundle = {
      id: bundle?.id ?? "KIT-" + Date.now().toString(36).toUpperCase(),
      version: bundle?.version ?? 0,
      name: name.trim(),
      ar: ar.trim() || undefined,
      supplier,
      price: parsePrice(price.trim()),
      image,
      photos,
      status,
      components: rows.filter((row) => row.offerId && row.quantity > 0),
      year: year ? Number(year) : undefined,
    };
    if (send({ type: "bundle", role, supplier, bundle: payload }, "Bundle saved"))
      close();
  };
  return (
    <Dialog title={t(bundle ? "Edit bundle" : "New bundle")} close={close}>
      <div className="stack">
        <label>
          {t("Name")}
          <input value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label>
          {t("Arabic name")}
          <input
            dir="rtl"
            value={ar}
            onChange={(event) => setAr(event.target.value)}
          />
        </label>
        {role === "admin" && (
          <label>
            {t("Supplier")}
            <select
              value={supplier}
              onChange={(event) => {
                setSupplier(event.target.value);
                setRows([]);
              }}
            >
              {(shop.suppliers ?? []).map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t("Price (EGP)")}
          <input
            inputMode="decimal"
            placeholder={t("0.00")}
            aria-invalid={parsePrice(price.trim()) <= 0}
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </label>
        <label>
          {t("Status")}
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as Bundle["status"])}
          >
            {offerStatuses.map((option: string) => (
              <option key={option} value={option}>
                {t(option)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Academic year")}
          <select value={year} onChange={(event) => setYear(event.target.value)}>
            <option value="">{t("Not a student set")}</option>
            {[1, 2, 3, 4, 5, 6].map((option) => (
              <option key={option} value={option}>
                {t("Year {{year}}", { year: number(option) })}
              </option>
            ))}
          </select>
        </label>
        <ImagePicker
          image={image}
          photos={photos}
          choose={(value, set) => {
            setImage(value);
            setPhotos(set);
          }}
          busy={busy}
          setBusy={setBusy}
          title="Product photo"
        />
        <div className="stack">
          <strong>{t("What is in the set")}</strong>
          <div className="bundle-lines">
            {rows.map((row, index) => (
              <div className="bundle-line" key={index}>
                <select
                  aria-label={t("Offer")}
                  dir="ltr"
                  value={row.offerId}
                  onChange={(event) => {
                    const chosen = event.target.value;
                    const twin = rows.findIndex(
                      (candidate, at) => at !== index && candidate.offerId === chosen,
                    );
                    // The same offer twice is one row with a bigger quantity.
                    if (chosen && twin >= 0) {
                      setRows(
                        rows
                          .map((candidate, at) =>
                            at === twin
                              ? {
                                  ...candidate,
                                  quantity: candidate.quantity + rows[index].quantity,
                                }
                              : candidate,
                          )
                          .filter((_, at) => at !== index),
                      );
                      return;
                    }
                    setRows(
                      rows.map((candidate, at) =>
                        at === index ? { ...candidate, offerId: chosen } : candidate,
                      ),
                    );
                  }}
                >
                  <option value="">{t("Choose an offer")}</option>
                  {choices.map((choice) => (
                    <option key={choice.id} value={choice.id}>
                      {choice.label}
                    </option>
                  ))}
                </select>
                <input
                  aria-label={t("Quantity")}
                  inputMode="numeric"
                  value={row.quantity}
                  onChange={(event) =>
                    setRows(
                      rows.map((candidate, at) =>
                        at === index
                          ? { ...candidate, quantity: Number(event.target.value) || 1 }
                          : candidate,
                      ),
                    )
                  }
                />
                <button
                  className="icon danger"
                  aria-label={t("Remove")}
                  onClick={() => setRows(rows.filter((_, at) => at !== index))}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <button
            className="text-link"
            onClick={() => setRows([...rows, { offerId: "", quantity: 1 }])}
          >
            {t("Add an offer")}
          </button>
          <small>
            {t("The offers add up to")} <bdi>{money(parts)}</bdi> ·{" "}
            {number(rows.length)} {t("offers")}
          </small>
        </div>
        <div className="inline">
          <button className="primary" onClick={save}>
            {t("Save bundle")}
          </button>
          <button className="text-link" onClick={close}>
            {t("Cancel")}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
