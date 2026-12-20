import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Photo } from "@shop/core/ui";
import { useLocale } from "@shop/core/i18n";
import type { Product } from "../../domain/shop";

// Decode and re-encode local images to strip metadata and keep demo storage small.
export async function preparePhoto(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size === 0 ||
    file.size > 5 * 1024 * 1024
  )
    throw Error("Invalid image");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context || !bitmap.width || !bitmap.height)
      throw Error("Invalid image");
    for (const edge of [960, 720, 480, 320]) {
      const ratio = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
      canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/webp", 0.82);
      if (data.startsWith("data:image/") && data.length <= 240000) return data;
    }
    throw Error("Image too large");
  } finally {
    bitmap.close();
  }
}
type Props = {
  title?: "Product photo" | "Category image" | "Banner image";
  image: Product["image"];
  choose: (image: Product["image"]) => void;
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
  const empty = typeof image === "number" && image === 0 && !clearable;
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
      choose(await preparePhoto(file));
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
        {uploaded || sample ? <Photo image={image} /> : <ImagePlus size={27} />}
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
