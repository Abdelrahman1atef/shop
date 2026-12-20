import { useState, useEffect, useRef, type ReactNode } from "react";
import { Globe2, X } from "lucide-react";
import { useLocale } from "./locale";
import { useShop } from "./ShopProvider";
import { type Product } from "../domain/shop";

import { type Selection } from "../domain/options";
export function LineOptions({
  options = {},
  packSize,
}: {
  options?: Selection;
  packSize?: number;
}) {
  const { t } = useLocale();
  if (!packSize && !Object.keys(options).length) return null;
  return (
    <small style={{ display: "block" }}>
      {packSize && (
        <strong>
          {t("Pack of")} {packSize}
          {Object.keys(options).length ? " · " : ""}
        </strong>
      )}
      {Object.entries(options).map(([key, value], i) => (
        <span key={key}>
          {i > 0 && " · "}
          <bdi>{t(key) + " " + t(value)}</bdi>
        </span>
      ))}
    </small>
  );
}
export function Photo({
  image,
  sheet = "products",
}: {
  image: Product["image"];
  sheet?: "products" | "studio" | "macro";
}) {
  const [loaded, setLoaded] = useState("");
  const src = typeof image === "string" ? image : "/" + sheet + ".png";
  const ready = loaded === src;
  return (
    <span
      aria-hidden="true"
      className={
        "photo" +
        (typeof image === "string" ? " uploaded" : "") +
        (ready ? "" : " photo-loading")
      }
    >
      <img
        key={src}
        src={src}
        alt=""
        onLoad={() => setLoaded(src)}
        onError={() => setLoaded("")}
        style={
          typeof image === "number"
            ? {
                transform:
                  "translate(" +
                  -(image % 4) * 25 +
                  "%, " +
                  (-Math.floor(image / 4) * 100) / 3 +
                  "%)",
              }
            : undefined
        }
      />
    </span>
  );
}
export function Logo({ href = "/" }: { href?: string } = {}) {
  return (
    <a href={href} className="logo" dir="ltr" aria-label="Kelancare">
      <img
        width="158"
        height="40"
        src="/brand/kelancare-lockup.svg"
        alt="Kelancare"
      />
      <img
        width="158"
        height="40"
        src="/brand/kelancare-lockup-white.svg"
        alt="Kelancare"
      />
    </a>
  );
}
export function Language() {
  const { toggle, rtl } = useLocale();
  return (
    <button className="inline language" onClick={toggle}>
      <Globe2 size={18} />
      {rtl ? "English" : "العربية"}
    </button>
  );
}
export function Apps() {
  const { t } = useLocale();
  return (
    <div className="apps">
      <a href="/">{t("Storefront")}</a>
      <a href="/admin/">{t("Super admin")}</a>
      <a href="/supplier/">{t("Supplier")}</a>
    </div>
  );
}
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useLocale();
  const { error } = useShop();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dialog-inner">
        <div className="between">
          <h2>{title}</h2>
          <button aria-label={t("Close")} className="icon" onClick={close}>
            <X />
          </button>
        </div>
        {error && (
          <p className="warning" role="alert">
            {error}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}
