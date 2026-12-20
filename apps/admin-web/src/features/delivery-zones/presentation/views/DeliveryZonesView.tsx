import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  MapPin,
  Plus,
  PenLine,
  Star,
  ChevronRight,
  Globe2,
  Building2,
  Truck,
} from "lucide-react";
import { parsePrice } from "@shop/shared/domain/shop";
import { type Zone } from "@shop/shared/domain/delivery";
import { useLocale } from "@shop/core/i18n/index";
import { useShop, useShopReload } from "@shop/shared/state/use_shop";
import { SkeletonCards, SkeletonGroup } from "@shop/core/ui";
import { ScreenState } from "@shop/shared/presentation/widgets/ScreenState";
import { useDeliveryZonesScreen } from "../../state/use_delivery_zones_screen";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import { MapPicker } from "@shop/shared/presentation/widgets/MapPicker";
import "../styles/delivery.css";

const headings = ["Countries", "Cities", "Districts"] as const;
const add = ["Add country", "Add city", "Add district"];
type Draft = { level: number; zone: Zone };
function ZoneEditor({
  draft: { zone, level },
  close,
  saved,
}: {
  draft: Draft;
  close: () => void;
  saved: (z: Zone) => void;
}) {
  const { shop, send } = useShop();
  const { t, label } = useLocale();
  const parent = shop.zones.find((z) => z.id === zone.parent);
  const [map, show] = useState(false);
  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({ defaultValues: { ...zone, amount: String(zone.fee / 100) } });
  const center = watch("center");
  const input = watch("amount");
  const fee = parsePrice(input);
  const valid = fee > 0 || /^0{1,6}(\.0{1,2})?$/.test(input);
  const submit = handleSubmit((values) => {
    if (!valid) return;
    const result = { ...values, fee };
    if (
      send({ type: "zone", role: "admin", zone: result }, "Delivery zone saved")
    )
      saved(result);
  });
  return (
    <>
      <Dialog
        title={t(zone.version ? "Edit delivery zone" : add[level])}
        close={close}
      >
        <form className="stack zone-form" onSubmit={submit}>
          {parent && (
            <strong className="inline">
              <MapPin size={17} />
              {label(parent)}
            </strong>
          )}
          <div className="pair">
            <label>
              {t("English name")}
              <input dir="ltr" required maxLength={55} {...register("name")} />
            </label>
            <label>
              {t("Arabic name")}
              <input dir="rtl" required maxLength={55} {...register("ar")} />
            </label>
          </div>
          <label>
            {t("Delivery fee (EGP)")}
            <input
              required
              inputMode="decimal"
              {...register("amount")}
              aria-invalid={!valid}
            />
          </label>
          <small>
            {t(
              valid
                ? "Enter zero for free delivery."
                : "Use a non-negative amount with up to two decimals.",
            )}
          </small>
          <label className="inline">
            <input type="checkbox" {...register("enabled")} />
            {t("Delivery enabled")}
          </label>
          {level === 2 && (
            <label className="inline">
              <input type="checkbox" {...register("popular")} />
              {t("Show in popular locations")}
            </label>
          )}
          <div className="zone-center stack">
            <button
              className="text-link"
              type="button"
              onClick={() => show(true)}
            >
              <MapPin size={17} />
              {t("Choose map center")}
            </button>
            {center ? (
              <bdi dir="ltr">
                {center.latitude}, {center.longitude}
              </bdi>
            ) : (
              <small>
                {t("Optional starting point for the checkout map.")}
              </small>
            )}
          </div>
          <button className="primary" disabled={!valid || isSubmitting}>
            {t("Save location")}
          </button>
        </form>
      </Dialog>
      {map && (
        <MapPicker
          initial={
            center ?? parent?.center ?? { latitude: 26.8, longitude: 30.8 }
          }
          zoom={
            center ? [6, 12, 15][level] : parent?.center ? [4, 6, 12][level] : 3
          }
          close={() => show(false)}
          choose={(p) => {
            setValue("center", p);
            show(false);
          }}
        />
      )}
    </>
  );
}
export function DeliveryZonesView() {
  const { clear } = useShop();
  const reload = useShopReload();
  const screen = useDeliveryZonesScreen();
  const { t, label, money, number } = useLocale();
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [edit, open] = useState<Draft>();
  const zones = screen.status === "success" ? screen.zones : [];
  const countries = zones.filter((z) => !z.parent);
  const nation = countries.find((z) => z.id === country) ?? countries[0];
  const cities = zones.filter((z) => z.parent === nation?.id && z.parent);
  const town = cities.find((z) => z.id === city) ?? cities[0];
  const districts = zones.filter((z) => z.parent === town?.id && z.parent);
  function select(level: number, id: string) {
    if (level === 0) {
      setCountry(id);
      setCity("");
    }
    if (level === 1) setCity(id);
  }
  return (
    <div className="stack zones">
      <div className="panel zone-note inline">
        <Truck size={26} />
        <div>
          <strong>{t("Delivery rates")}</strong>
          <p>
            {t(
              "District fees override city fees. Unlisted cities use the country rate. Pausing a location also pauses its districts.",
            )}
          </p>
        </div>
      </div>
      <ScreenState
        screen={screen}
        loading={
          <SkeletonGroup label={t("Loading delivery zones…")}>
            <SkeletonCards count={3} height={260} />
          </SkeletonGroup>
        }
        errorTitle={t("We could not load the delivery zones.")}
        onRetry={reload}
        retryLabel={t("Retry")}
      >
        <div className="zone-columns">
          {[countries, cities, districts].map((rows, level) => {
            const Icon = [Globe2, Building2, MapPin][level];
            const parent = [undefined, nation, town][level];
            const current = [nation, town][level];
            return (
              <section className="panel zone-list" key={headings[level]}>
                <h2 className="inline">
                  <Icon size={19} />
                  {t(headings[level])}
                  <small>{number(rows.length)}</small>
                </h2>
                <button
                  className="text-link"
                  disabled={level > 0 && !parent}
                  onClick={() =>
                    open({
                      level,
                      zone: {
                        name: "",
                        ar: "",
                        id: crypto.randomUUID(),
                        parent: parent?.id,
                        fee: parent?.fee ?? 0,
                        enabled: true,
                        popular: false,
                        version: 0,
                      },
                    })
                  }
                >
                  <Plus size={17} />
                  {t(add[level])}
                </button>
                {!rows.length && <small>{t("No locations here yet.")}</small>}
                {rows.map((z) => (
                  <div
                    key={z.id}
                    className={
                      "zone-row inline" +
                      (z.id === current?.id ? " selected" : "")
                    }
                  >
                    <button
                      className="between"
                      aria-pressed={
                        level < 2 ? z.id === current?.id : undefined
                      }
                      onClick={() =>
                        level === 2
                          ? open({ level, zone: z })
                          : select(level, z.id)
                      }
                    >
                      <span>
                        <strong>
                          <bdi>{label(z)}</bdi>
                          {z.popular && (
                            <Star
                              size={14}
                              aria-label={t("Popular")}
                              fill="currentColor"
                            />
                          )}
                        </strong>
                        <small>
                          {!z.enabled ||
                          parent?.enabled === false ||
                          (level === 2 && !nation.enabled)
                            ? t("Paused")
                            : z.fee
                              ? money(z.fee)
                              : t("Free delivery")}
                        </small>
                      </span>
                      {level < 2 && (
                        <ChevronRight className="direction" size={16} />
                      )}
                    </button>
                    <button
                      className="icon"
                      aria-label={t("Edit") + " " + label(z)}
                      onClick={() => open({ zone: z, level })}
                    >
                      <PenLine size={16} />
                    </button>
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      </ScreenState>
      {edit && (
        <ZoneEditor
          draft={edit}
          close={() => {
            open(undefined);
            clear();
          }}
          saved={(z) => {
            select(edit.level, z.id);
            open(undefined);
          }}
        />
      )}
    </div>
  );
}
