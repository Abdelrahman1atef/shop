import { useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowUp, ArrowDown } from "lucide-react";
import type { Banner } from "../../../../domain/shop";
import { useLocale } from "@shop/core/i18n";
import { useShop } from "../../../../state/use_shop";
import { bannerArt, bannerCopy, languages } from "../../../../domain/content";
import { Dialog } from "../../../../presentation/widgets/AppDialog";
import { ImagePicker } from "../../../../presentation/widgets/ImagePicker";
import type { PhotoSet } from "@shop/core/validation/image";

const destinations = [
  "Shop all",
  "Offers",
  "Packages",
  "New arrivals",
  "Best sellers",
];
export function BannerControls({
  banner,
  index,
}: {
  banner: Banner;
  index: number;
}) {
  const { t, label, number } = useLocale();
  const { shop, send } = useShop();
  const [busy, setBusy] = useState(false);
  const {
    register,
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<Banner>({ defaultValues: banner });
  const stale = watch("version") !== banner.version;
  const save = handleSubmit((data) => {
    if (
      !busy &&
      !stale &&
      isDirty &&
      send({ type: "banner", role: "admin", banner: data }, "Banner saved")
    )
      reset({ ...data, version: data.version + 1 });
  });
  const image = watch("image");
  return (
    <form onSubmit={save} className="banner-config stack">
      <div className="between">
        <label className="inline">
          <input type="checkbox" {...register("visible")} />
          {t("Show on homepage")}
        </label>
        <div className="inline">
          <small>
            {t("Position")} {number(index + 1)} / {number(shop.banners.length)}
          </small>
          {([-1, 1] as const).map((step) => {
            const Icon = step === 1 ? ArrowDown : ArrowUp;
            return (
              <button
                type="button"
                key={step}
                className="icon"
                aria-label={t(step === 1 ? "Move later" : "Move earlier")}
                disabled={
                  busy ||
                  isDirty ||
                  stale ||
                  index + step < 0 ||
                  index + step >= shop.banners.length
                }
                onClick={() => {
                  if (
                    send(
                      { type: "banner", role: "admin", banner, step },
                      "Banner saved",
                    )
                  )
                    reset({ ...banner, version: banner.version + 1 });
                }}
              >
                <Icon size={18} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="banner-art">
        <img alt={t("Banner preview")} src={image ?? bannerArt(banner.id)} />
        <ImagePicker
          title="Banner image"
          image={image ?? 0}
          photos={watch("photos")}
          busy={busy}
          setBusy={setBusy}
          clearable
          clear={() => {
            setValue("image", undefined, { shouldDirty: true });
            setValue("photos", undefined, { shouldDirty: true });
          }}
          choose={(img, photos) => {
            setValue("image", typeof img === "string" ? img : undefined, {
              shouldDirty: true,
            });
            setValue("photos", photos, { shouldDirty: true });
          }}
        />
      </div>
      <label className="stack">
        {t("Shop now destination")}
        <select {...register("target")}>
          {destinations.map((id) => (
            <option key={id} value={id}>
              {t(id)}
            </option>
          ))}
          {shop.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {label(c)}
            </option>
          ))}
        </select>
      </label>
      {stale && (
        <p className="warning" role="alert">
          {t("This item changed. Please reopen it.")}
        </p>
      )}
      <div className="between">
        <button
          disabled={busy || (!isDirty && !stale)}
          type="button"
          className="text-link"
          onClick={() => reset(banner)}
        >
          {t(stale ? "Reload saved settings" : "Discard changes")}
        </button>
        <button
          className="primary"
          disabled={busy || !isDirty || isSubmitting || stale}
        >
          {t("Save banner")}
        </button>
      </div>
    </form>
  );
}

export function NewBanner({
  close,
  created,
}: {
  close: () => void;
  created: (id: Banner["id"]) => void;
}) {
  const { t, label } = useLocale();
  const { shop, send, clear } = useShop();
  const [busy, wait] = useState(false);
  const [image, setImage] = useState<string>();
  const [photos, setPhotos] = useState<PhotoSet>();
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<{
    copy: typeof shop.pages.hero;
    target: Banner["target"];
    visible: boolean;
  }>({ defaultValues: { target: "Shop all", visible: true } });
  const submit = handleSubmit(({ copy, target, visible }) => {
    if (busy || !bannerCopy.safeParse(copy).success) return;
    const banner: Banner = {
      id: `banner-${crypto.randomUUID()}`,
      target,
      visible,
      version: 1,
      image,
      photos,
    };
    if (
      send({ type: "newBanner", role: "admin", banner, copy }, "Banner saved")
    )
      created(banner.id);
  });
  return (
    <Dialog
      title={t("Add banner")}
      close={() => {
        clear();
        close();
      }}
    >
      <form onSubmit={submit} className="stack banner-new">
        <div className="pair">
          {languages.map((lang) => (
            <section
              className="stack"
              key={lang}
              dir={lang === "ar" ? "rtl" : "ltr"}
            >
              <strong>{lang === "ar" ? "العربية" : "English"}</strong>
              {(["title", "intro", "body"] as const).map((field) => (
                <label key={field}>
                  {t(
                    {
                      title: "Headline",
                      intro: "Second line",
                      body: "Banner description",
                    }[field],
                  )}
                  <input
                    lang={lang}
                    required
                    pattern={".*\\S.*"}
                    maxLength={field === "body" ? 140 : 35}
                    {...register(`copy.${lang}.${field}`)}
                  />
                </label>
              ))}
            </section>
          ))}
        </div>
        <ImagePicker
          title="Banner image"
          busy={busy}
          setBusy={wait}
          image={image ?? 0}
          photos={photos}
          clearable
          clear={() => {
            setImage(undefined);
            setPhotos(undefined);
          }}
          choose={(img, set) => {
            setImage(typeof img === "string" ? img : undefined);
            setPhotos(set);
          }}
        />
        {!image && (
          <small>
            {t("The default dental image will be used until you add a photo.")}
          </small>
        )}
        <label>
          {t("Shop now destination")}
          <select {...register("target")}>
            {destinations.map((name) => (
              <option key={name} value={name}>
                {t(name)}
              </option>
            ))}
            {shop.categories.map((c) => (
              <option value={c.id} key={c.id}>
                {label(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="inline">
          <input type="checkbox" {...register("visible")} />
          {t("Show on homepage")}
        </label>
        <button className="primary" disabled={isSubmitting || busy}>
          {t("Create banner")}
        </button>
      </form>
    </Dialog>
  );
}
