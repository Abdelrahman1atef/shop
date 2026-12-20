import { useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { Dialog, Photo } from "../../core/ui/components";
import { useLocale } from "../../core/ui/locale";
import { configuredName, defaults } from "../../core/domain/options";
import type { Product } from "../../core/domain/shop";
import { Favorite, OfferBadge } from "./Catalog";

const views = ["Studio view", "Front view", "Close-up"];
export function ProductGallery({ p, packed }: { p: Product; packed: boolean }) {
  const { t, label, rtl } = useLocale();
  const [index, setView] = useState(0);
  const uploaded = typeof p.image === "string";
  const view = uploaded ? 0 : index;
  const [zoom, expand] = useState(false);
  const picture = (index: number) => (
    <span key={index} className={"shot shot-" + index}>
      <Photo
        image={p.image}
        sheet={index === 0 ? "studio" : index === 2 ? "macro" : "products"}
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
          {picture(view)}
          <span className="icon">
            <Maximize2 size={18} />
          </span>
        </button>
        <Favorite product={p} />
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
          <div className="zoom-shot">{picture(view)}</div>
          {!uploaded && thumbnails}
        </Dialog>
      )}
    </div>
  );
}
