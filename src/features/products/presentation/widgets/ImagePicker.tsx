import { useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Photo } from "../../../../core/ui";
import { useLocale } from "../../../../core/i18n/index";
import type { Product } from "../../../../shared/domain/shop";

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
};
export function ImagePicker({
  image,
  choose,
  busy,
  setBusy,
  title = "Product photo",
}: Props) {
  const { t } = useLocale();
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, drag] = useState(false);
  const [error, fail] = useState(false);
  const uploaded = typeof image === "string";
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
        {uploaded ? <Photo image={image} /> : <ImagePlus size={27} />}
        <strong>
          {t(
            busy
              ? "Preparing image…"
              : uploaded
                ? "Replace photo"
                : "Drop an image or browse",
          )}
        </strong>
        <small>{t("JPG, PNG or WebP up to 5 MB")}</small>
      </button>
      {uploaded && (
        <button
          type="button"
          className="text-link"
          onClick={() => {
            fail(false);
            choose(0);
          }}
        >
          <Trash2 size={15} />
          {t("Remove photo")}
        </button>
      )}
      {error && (
        <p className="warning" role="alert">
          {t("Choose one valid JPG, PNG or WebP image up to 5 MB.")}
        </p>
      )}
      {title !== "Banner image" && (
        <>
          <small>{t("Or choose a sample")}</small>
          <div className="photos">
            {Array.from({ length: 12 }, (_, i) => (
              <button
                key={i}
                type="button"
                aria-label={t(title) + " " + (i + 1)}
                aria-pressed={image === i}
                onClick={() => {
                  choose(i);
                  fail(false);
                }}
              >
                <Photo image={i} />
              </button>
            ))}
          </div>
        </>
      )}
    </fieldset>
  );
}
