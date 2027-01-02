import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import {
  LocateFixed,
  MapPin,
  Trash2,
  Plus,
  Star,
  MapPinned,
  Check,
} from "lucide-react";
import { deliverySchema, type Delivery } from "@shop/shared/domain/shop";
import { blockedPhone } from "@shop/shared/domain/customers";
import type { LocationState } from "../../state/checkout_states";
import { Dialog } from "@shop/shared/presentation/widgets/AppDialog";
import { useLocale } from "@shop/core/i18n/index";
import { useShop } from "@shop/shared/state/use_shop";
import { useSession } from "@shop/shared/state/session";

import { deliveryBook } from "@shop/shared/domain/shop";
import { quote } from "@shop/shared/domain/delivery";
import { MapPicker } from "@shop/shared/presentation/widgets/MapPicker";

const fieldLabels = {
  label: "Location name",
  recipient: "Recipient name",
  phone: "Phone number",
  city: "City",
  district: "District",
  address: "Street, building and apartment",
  notes: "Delivery notes (optional)",
};
const sample: Delivery = {
  recipient: "",
  phone: "",
  city: "Cairo",
  district: "Maadi",
  address: "",
  notes: "",
};
export function DeliveryFields({
  place,
  rateChanged,
  gps,
  status,
}: {
  rateChanged: (fee: number | undefined, district: string | undefined) => void;
  gps: LocationState;
  status: (value: LocationState) => void;
  place: (delivery: Delivery, remember: boolean) => void;
}) {
  const { t, label, money } = useLocale();
  const { shop, send } = useShop();
  const [map, openMap] = useState(false);
  const [newId] = useState(() => crypto.randomUUID());
  // Saved locations belong to the signed-in person; a guest types an address instead of picking
  // one out of a book that is not theirs.
  const session = useSession("customer");
  const locations = session ? deliveryBook(shop) : [];
  const countries = shop.zones.filter((z) => !z.parent);
  const [picker, pick] = useState(false);
  const [remember, keep] = useState(true);
  const [invalid, show] = useState<string[]>([]);

  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  const example = {
    ...sample,
    id: newId,
    label: t("Clinic"),
    country:
      countries.find((z) => z.id === "eg")?.name ??
      countries[0]?.name ??
      "Egypt",
    recipient: sample.recipient,
    city: t(sample.city),
    district: t(sample.district),
    address: t(sample.address),
  };
  const { register, watch, setValue, reset, getValues, setFocus } =
    useForm<Delivery>({
      defaultValues: shop.delivery
        ? {
            ...shop.delivery,
            id: shop.delivery.id ?? "legacy",
            country: shop.delivery.country ?? "Egypt",
          }
        : example,
    });
  const city = watch("city");
  // A blocked number cannot order, and the person should hear it before they press the button
  // rather than as a failure afterwards. The command refuses it either way.
  const blocked = blockedPhone(shop.customers, watch("phone") ?? "");
  const pin = watch("pin");
  const country = watch("country") ?? "Egypt";
  const district = watch("district");
  const activeId = watch("id");
  const [baseline, setBaseline] = useState(shop.delivery);
  const active = locations.find((a) => a.id === activeId);
  const stale = JSON.stringify(baseline) !== JSON.stringify(active);
  const { fee, nation, town, area, rate, center } = quote(
    shop.zones,
    country,
    city,
    district,
  );
  const cities = shop.zones.filter(
    (z) => z.parent === nation?.id && z.enabled && z.parent,
  );
  const areas = shop.zones.filter(
    (z) => z.parent === town?.id && z.enabled && z.parent,
  );
  // The summary names the district its fee belongs to, so the rate and its name travel
  // together: a line reading ٣٥ with no district would be a number nobody can check. The name is
  // resolved here, into a string, so the effect depends on a value rather than on a render.
  const districtName = rate ? label(rate) : undefined;
  useEffect(() => {
    rateChanged(stale ? undefined : fee, stale ? undefined : districtName);
  }, [fee, stale, districtName, rateChanged]);
  function selectAddress(address?: Delivery) {
    setBaseline(address);
    clearPin();
    show([]);
    keep(true);
    if (address)
      reset({
        ...address,
        id: address.id ?? "legacy",
        country: address.country ?? "Egypt",
      });
    else
      reset({
        ...example,
        id: crypto.randomUUID(),
        label: "",
        city: "",
        district: "",
        address: "",
        notes: "",
        recipient: getValues("recipient"),
        phone: getValues("phone"),
      });
  }
  function pickArea(cityName: string, districtName: string) {
    clearPin();
    setValue("city", cityName);
    setValue("district", districtName);
    show((keys) => keys.filter((key) => key !== "city" && key !== "district"));
    pick(false);
  }
  const popular = shop.zones.filter(
    (z) => z.popular && z.enabled && cities.some((c) => c.id === z.parent),
  );
  function clearPin() {
    request.current++;
    status("idle");
    setValue("pin", undefined);
  }
  function locate() {
    setValue("pin", undefined);
    const id = ++request.current;
    status("pending");
    const failed = () => {
      if (request.current === id) status("failed");
    };
    if (!navigator.geolocation) return failed();
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (id !== request.current) return;
          setValue("pin", {
            latitude: Number(coords.latitude.toFixed(5)),
            longitude: Number(coords.longitude.toFixed(5)),
          });
          status("idle");
        },
        failed,
        { timeout: 10000, maximumAge: 0 },
      );
    } catch {
      failed();
    }
  }
  function submit(saveOnly: boolean) {
    if (gps === "pending" || stale) return;
    if (!saveOnly && blocked) return;
    const result = deliverySchema.safeParse(getValues());
    if (!result.success) {
      const keys = result.error.issues.map((issue) => String(issue.path[0]));
      show(keys);
      setFocus(keys[0] as keyof Delivery);
      return;
    }
    show([]);
    if (saveOnly) {
      if (send({ type: "delivery", delivery: result.data }, "Address saved")) {
        setBaseline(result.data);
        keep(true);
      }
    } else place(result.data, remember);
  }
  return (
    <>
      {map && (
        <MapPicker
          initial={pin ?? center ?? { latitude: 26.8, longitude: 30.8 }}
          zoom={pin ? 17 : area?.center ? 15 : town?.center ? 12 : 6}
          close={() => openMap(false)}
          choose={(p) => {
            clearPin();
            setValue("pin", p);
            openMap(false);
          }}
        />
      )}
      {picker && (
        <Dialog title={t("Choose delivery area")} close={() => pick(false)}>
          {cities.map((c) => (
            <div className="area-group" key={c.id}>
              <div className="between">
                <h3>
                  {label(c)} · <bdi>{money(c.fee)}</bdi>
                </h3>
                <button
                  className="text-link"
                  aria-label={t("Choose city") + " " + label(c)}
                  onClick={() => pickArea(label(c), "")}
                >
                  {t("Choose city")}
                </button>
              </div>
              <div className="inline">
                {shop.zones
                  .filter((a) => a.parent === c.id && a.enabled)
                  .sort((a, b) => Number(b.popular) - Number(a.popular))
                  .map((a) => (
                    <button
                      className="secondary"
                      key={a.id}
                      aria-label={label(a)}
                      aria-pressed={area?.id === a.id}
                      onClick={() => pickArea(label(c), label(a))}
                    >
                      {a.popular && <Star size={14} />}
                      {label(a)}
                      <small>{money(a.fee)}</small>
                    </button>
                  ))}
              </div>
            </div>
          ))}
          <small>
            {t("You can also type any city and district at checkout.")}
          </small>
        </Dialog>
      )}
      <form
        id="delivery-form"
        className="purchase-panel delivery-form stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        <div className="between">
          <h2 className="inline">
            <MapPin size={22} />
            {t("Delivery address")}
          </h2>
          <button
            className="text-link"
            type="button"
            onClick={() => pick(true)}
          >
            {t("Choose delivery area")}
          </button>
        </div>
        <small>
          {t(
            "Demo only. Orders and any selected location are stored in this browser.",
          )}
        </small>
        {locations.length > 0 && (
          <div className="address-book stack">
            <div className="between">
              <strong>{t("Saved locations")}</strong>
              <button
                className="text-link"
                type="button"
                onClick={() => selectAddress()}
              >
                <Plus size={16} />
                {t("New address")}
              </button>
            </div>
            <div className="address-cards">
              {locations.map((entry, i) => {
                const selected = entry.id === activeId;
                return (
                  <div
                    className={"address-card" + (selected ? " active" : "")}
                    key={entry.id}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => selectAddress(entry)}
                    >
                      <strong className="between">
                        <bdi>{entry.label || entry.district}</bdi>
                        {selected && <Check size={17} />}
                      </strong>
                      <small>
                        <bdi>{entry.address}</bdi>
                      </small>
                      <small>
                        <bdi>
                          {entry.district} · {entry.city}
                        </bdi>
                      </small>
                    </button>
                    <div className="between">
                      {i === 0 ? (
                        <small className="inline">
                          <Star size={14} />
                          {t("Default")}
                        </small>
                      ) : (
                        <button
                          className="text-link"
                          type="button"
                          onClick={() =>
                            send(
                              { type: "delivery", makeDefault: entry.id },
                              "Default location updated",
                            )
                          }
                        >
                          {t("Set default")}
                        </button>
                      )}
                      <button
                        className="icon"
                        type="button"
                        aria-label={
                          t("Forget saved address") +
                          " " +
                          (entry.label || entry.district)
                        }
                        onClick={() => {
                          if (
                            send(
                              { type: "delivery", remove: entry.id },
                              "Saved address removed",
                            ) &&
                            selected
                          )
                            selectAddress(
                              locations.find((a) => a.id !== entry.id),
                            );
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {blocked && (
          <div role="alert" className="warning stack">
            {t(
              "This phone number is blocked. Contact the store to place an order.",
            )}
          </div>
        )}
        {stale && (
          <div role="alert" className="warning stack">
            {t(
              "This saved address changed. Reload it or select another location.",
            )}
            <button
              type="button"
              className="secondary"
              onClick={() => selectAddress(active)}
            >
              {t(active ? "Reload saved address" : "New address")}
            </button>
          </div>
        )}
        <div className="delivery-grid location-names">
          <label>
            {t("Location name")}
            <input
              dir="auto"
              maxLength={40}
              placeholder={t("Clinic, home or office")}
              {...register("label")}
            />
          </label>
          <label>
            {t("Country")}
            <select
              {...register("country", {
                onChange: () => {
                  setValue("city", "");
                  setValue("district", "");
                  clearPin();
                },
              })}
            >
              {!countries.some((c) => c.name === country) && (
                <option value={country}>{country}</option>
              )}
              {countries.map((c) => (
                <option key={c.id} disabled={!c.enabled} value={c.name}>
                  {label(c)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {popular.length > 0 && (
          <div className="popular-areas">
            <small>{t("Popular locations")}</small>
            <div className="inline">
              {popular.map((z) => (
                <button
                  type="button"
                  key={z.id}
                  aria-label={[
                    label(z),
                    label(cities.find((c) => c.id === z.parent)!),
                    money(z.fee),
                  ].join(" · ")}
                  aria-pressed={area?.id === z.id}
                  onClick={() =>
                    pickArea(
                      label(cities.find((c) => c.id === z.parent)!),
                      label(z),
                    )
                  }
                >
                  {label(z)} <bdi>{money(z.fee)}</bdi>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="delivery-grid">
          {(
            [
              "recipient",
              "phone",
              "city",
              "district",
              "address",
              "notes",
            ] as const
          ).map((key) => (
            <label key={key}>
              {t(fieldLabels[key])}
              <input
                aria-label={t(fieldLabels[key])}
                {...register(key, {
                  onChange: () => {
                    show((keys) => keys.filter((k) => k !== key));
                    if (key === "city") setValue("district", "");
                    if (
                      key === "city" ||
                      key === "district" ||
                      key === "address"
                    )
                      clearPin();
                  },
                })}
                autoComplete="off"
                type={key === "phone" ? "tel" : "text"}
                required={key !== "notes"}
                dir="auto"
                maxLength={
                  key === "address" || key === "notes"
                    ? 200
                    : key === "phone"
                      ? 16
                      : 100
                }
                aria-invalid={invalid.includes(key)}
                list={
                  key === "city" || key === "district"
                    ? key + "-options"
                    : undefined
                }
              />
              {invalid.includes(key) && (
                <small className="field-error">
                  {t(
                    key === "phone"
                      ? "Enter 7 to 15 digits."
                      : key === "address"
                        ? "Enter at least four characters."
                        : "This field is required.",
                  )}
                </small>
              )}
            </label>
          ))}
        </div>
        <datalist id="city-options">
          {cities.map((c) => (
            <option value={label(c)} key={c.id} />
          ))}
        </datalist>
        <datalist id="district-options">
          {areas.map((c) => (
            <option value={label(c)} key={c.id} />
          ))}
        </datalist>
        {fee === undefined ? (
          <p role="alert" className="warning">
            {t("Delivery is unavailable for this location.")}
          </p>
        ) : (
          rate && (
            <div className="between zone-quote">
              <span>
                {/* The district's fee, named the same way as the line in the order summary: it is
                    the address's charge, not a seller's delivery fee. */}
                {t("District fee")} · <bdi>{label(rate)}</bdi>
              </span>
              <strong>{fee === 0 ? t("Free delivery") : money(fee)}</strong>
            </div>
          )
        )}
        <div className="location-box stack">
          <div className="between">
            <button
              type="button"
              className="secondary"
              onClick={() => openMap(true)}
              disabled={gps === "pending"}
            >
              <MapPinned size={19} />
              {t("Pick on map")}
            </button>
            <small>{t("Opens OpenStreetMap")}</small>
          </div>
          <div className="between">
            <button
              type="button"
              className="text-link"
              disabled={gps === "pending"}
              onClick={locate}
            >
              <LocateFixed size={19} />
              {t(
                gps === "pending"
                  ? "Finding location…"
                  : "Use my current location",
              )}
            </button>
            {(pin || gps === "pending") && (
              <button className="text-link" type="button" onClick={clearPin}>
                {t(pin ? "Remove pin" : "Cancel")}
              </button>
            )}
          </div>
          {pin ? (
            <span className="inline" role="status">
              <MapPin size={18} />
              <bdi dir="ltr">
                {pin.latitude}, {pin.longitude}
              </bdi>
            </span>
          ) : (
            <small>
              {t(
                "Optional GPS pin. Check the street address before placing your order.",
              )}
            </small>
          )}
          {gps === "failed" && (
            <p role="alert" className="warning">
              {t("Location unavailable. Enter your address manually.")}
            </p>
          )}
        </div>
        <div className="between">
          <label className="inline">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => keep(e.target.checked)}
            />
            {t("Remember for next time")}
          </label>
          {session && (
            <button
              type="button"
              className="text-link"
              disabled={stale || gps === "pending"}
              onClick={() => submit(true)}
            >
              {t("Save address")}
            </button>
          )}
        </div>
        {invalid.length > 0 && (
          <p className="warning" role="alert">
            {t("Check your delivery details.")}
          </p>
        )}
      </form>
    </>
  );
}
