import { fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

/** A tiny upload the schema accepts, standing in for a photo a person picked. */
export const photoData = "data:image/webp;base64,ZmFrZQ==";

/**
 * Stubs the browser image pipeline and puts one file into the photo field, so a form that
 * requires an uploaded photo can be submitted in a test.
 */
export async function uploadPhoto(name = "photo.png") {
  const close = vi.fn();
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn().mockResolvedValue({ width: 1200, height: 900, close }),
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(photoData);
  fireEvent.change(screen.getByLabelText("Upload image"), {
    target: { files: [new File(["x"], name, { type: "image/png" })] },
  });
  await screen.findByText("Replace photo");
}
