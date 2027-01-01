import { useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { Photo } from "@shop/core/ui";
import { rowSizes, stageSizes } from "@shop/core/ui/photo_sources";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import { useLocale } from "@shop/core/i18n";
import { configuredName, defaults } from "@shop/shared/domain/options";
import type { Product } from "@shop/shared/domain/shop";
import { FavoriteButton } from "@shop/shared/presentation/widgets/product/FavoriteButton";
import { OfferBadge } from "@shop/shared/presentation/widgets/product/OfferBadge";

const views = ["Studio view", "Front view", "Close-up"];
export function ProductGallery({ p, packed }: { p: Product; packed: boolean }) {
  const { t, label, rtl } = useLocale();
  const [index, setView] = useState(0);
  const uploaded = typeof p.image === "string";
  const view = uploaded ? 0 : index;
  const [zoom, expand] = useState(false);
  // The stage photo is on screen when the page opens, so it is fetched eagerly and at the
  // size it is drawn; the thumbnails under it stay lazy.
  const picture = (index: number, stage = false) => (
    <span key={index} className={"shot shot-" + index}>
      <Photo
        image={p.image}
        photos={p.photos}
        missing={p.photoMissing}
        sheet={index === 0 ? "studio" : index === 2 ? "macro" : "products"}
        sizes={stage ? stageSizes : rowSizes}
        priority={stage}
      />
    </span>
  );
  const thumbnails = (
    <div className="thumbnails">
      {views.map((name, i) => (
        <button
          key={name}
          aria-label={t(name)}
          aria-pressed={view === i}
          onClick={() => setView(i)}
        >
          {picture(i)}
        </button>
      ))}
    </div>
  );
  const move = (by: number) =>
    setView((v) => (v + by + views.length) % views.length);
  return (
    <div
      className="gallery"
      onKeyDown={(e) => {
        if (!uploaded && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          e.preventDefault();
          move((e.key === "ArrowLeft" ? -1 : 1) * (rtl ? -1 : 1));
        }
      }}
    >
      <div className="gallery-stage">
        <button
          aria-label={t("Enlarge photo")}
          className="large-shot"
          onClick={() => expand(true)}
        >
          {picture(view, true)}
          <span className="icon">
            <Maximize2 size={18} />
          </span>
        </button>
        <FavoriteButton product={p} />
        <OfferBadge
          product={
            packed && p.pack
              ? { ...p, price: p.pack.price, original: p.pack.original }
              : p
          }
        />
      </div>
      {!uploaded && (
        <div className="gallery-controls inline">
          <button
            className="icon"
            aria-label={t("Previous photo")}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={20} className="direction" />
          </button>
          {thumbnails}
          <button
            className="icon"
            aria-label={t("Next photo")}
            onClick={() => move(1)}
          >
            <ChevronRight size={20} className="direction" />
          </button>
        </div>
      )}
      {zoom && (
        <Dialog
          title={configuredName(label(p), defaults(p))}
          close={() => expand(false)}
        >
          <div className="zoom-shot">{picture(view, true)}</div>
          {!uploaded && thumbnails}
        </Dialog>
      )}
    </div>
  );
}
