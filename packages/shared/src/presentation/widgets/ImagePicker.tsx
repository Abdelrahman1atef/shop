import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Photo } from "@shop/core/ui";
import { useLocale } from "@shop/core/i18n";
import type { PhotoSet } from "@shop/core/validation/image";
import type { Product } from "../../domain/shop";
import { encodePhoto } from "./photo_encode";
type Props = {
  title?: "Product photo" | "Category image" | "Banner image";
  image: Product["image"];
  /** The sizes generated at upload; an older photo has none and is drawn as it always was. */
  photos?: PhotoSet;
  choose: (image: Product["image"], photos?: PhotoSet) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  /**
   * Whether the photo can be taken away again. A banner falls back to the store's own artwork,
   * while a listing or a category must keep a photo, so only the banner sets this.
   */
  clearable?: boolean;
  clear?: () => void;
};
/**
 * The photo field. A listing or a category carries a photo the person uploaded; the bundled
 * sample images are not offered here any more. A record that still holds one of those samples
 * says so, and the upload replaces it.
 */
export function ImagePicker({
  image,
  photos,
  choose,
  busy,
  setBusy,
  title = "Product photo",
  clearable = false,
  clear,
}: Props) {
  const { t } = useLocale();
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, drag] = useState(false);
  const [error, fail] = useState(false);
  const uploaded = typeof image === "string";
  // A banner without a custom photo keeps the store's own artwork, so a number there is not a
  // sample image at all. A listing or a category that still points at the first bundled image is
  // an empty field; any other bundled image is a sample, and it says so.
  const sample = typeof image === "number" && image > 0 && !clearable;
  async function upload(files: FileList | null) {
    if (!files?.length || busy) return;
    const file = files[0];
    if (files.length !== 1) {
      fail(true);
      return;
    }
    fail(false);
    setBusy(true);
    try {
      const encoded = await encodePhoto(file);
      choose(encoded.image, encoded.photos);
    } catch {
      fail(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset className="image-picker" disabled={busy}>
      <legend>{t(title)}</legend>
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label={t("Upload image")}
        hidden
        onChange={(e) => {
          void upload(e.target.files);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className={"drop-zone" + (dragging ? " dragging" : "")}
        onClick={() => picker.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          drag(true);
        }}
        onDragLeave={() => drag(false)}
        onDrop={(e) => {
          e.preventDefault();
          drag(false);
          void upload(e.dataTransfer.files);
        }}
      >
        {uploaded || sample ? (
          <Photo image={image} photos={photos} sizes="96px" priority />
        ) : (
          <ImagePlus size={27} />
        )}
        <strong>
          {t(
            busy
              ? "Preparing image…"
              : uploaded
                ? "Replace photo"
                : "Upload a photo",
          )}
        </strong>
        <small>{t("JPG, PNG or WebP up to 5 MB")}</small>
      </button>
      {clearable && uploaded && clear && (
        <button type="button" className="text-link" onClick={clear}>
          <Trash2 size={15} />
          {t("Remove photo")}
        </button>
      )}
      {sample && (
        <p className="warning" role="status">
          {t("This still uses one of the store's sample images. Upload the real photo.")}
        </p>
      )}
      {error && (
        <p className="warning" role="alert">
          {t("Choose one valid JPG, PNG or WebP image up to 5 MB.")}
        </p>
      )}
    </fieldset>
  );
}
