import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { Photo } from "@shop/core/ui";
import type { PhotoSet } from "@shop/core/validation/image";

const full = "data:image/webp;base64,RlVJTA==";
const photos: PhotoSet = {
  card: { src: "data:image/webp;base64,Q0FSRA==", width: 480, height: 360 },
  thumb: { src: "data:image/webp;base64,VEhVTUI=", width: 160, height: 120 },
  lqip: "data:image/webp;base64,TFFJUA==",
  width: 1200,
  height: 900,
};

afterEach(cleanup);

function image(container: HTMLElement) {
  return container.querySelector("img")!;
}

describe("PHOTO-RENDER one file per box", () => {
  it("offers the three generated sizes and the box the photo is drawn in", () => {
    const { container } = render(<Photo image={full} photos={photos} sizes="240px" />);
    const img = image(container);
    expect(img.getAttribute("src")).toBe(full);
    expect(img.getAttribute("srcset")).toBe(
      `data:image/webp;base64,VEhVTUI= 160w, data:image/webp;base64,Q0FSRA== 480w, ${full} 1200w`,
    );
    expect(img.getAttribute("sizes")).toBe("240px");
    // The intrinsic box reserves the space, so the photo cannot shift the page when it lands.
    expect(img.getAttribute("width")).toBe("1200");
    expect(img.getAttribute("height")).toBe("900");
  });

  it("defers a photo below the fold and decodes it off the main thread", () => {
    const { container } = render(<Photo image={full} photos={photos} />);
    const img = image(container);
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("decoding")).toBe("async");
  });

  it("fetches the photo that is on screen at load eagerly", () => {
    const { container } = render(<Photo image={full} photos={photos} priority />);
    const img = image(container);
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")).toBe("high");
  });

  it("paints the tiny placeholder under the photo while it decodes", () => {
    const { container } = render(<Photo image={full} photos={photos} />);
    const box = container.querySelector(".photo")!;
    expect(box.classList.contains("has-placeholder")).toBe(true);
    expect((box as HTMLElement).style.backgroundImage).toContain("data:image/webp;base64,TFFJUA==");
    expect(box.classList.contains("photo-loading")).toBe(true);
  });

  it("keeps drawing a photo that has no generated sizes, as it always did", () => {
    const { container } = render(<Photo image={full} />);
    const img = image(container);
    expect(img.getAttribute("src")).toBe(full);
    expect(img.getAttribute("srcset")).toBeNull();
    expect(img.getAttribute("width")).toBeNull();
    expect(container.querySelector(".photo")!.classList.contains("has-placeholder")).toBe(false);
  });

  it("draws a bundled sample from its own WebP sheet", () => {
    const { container } = render(<Photo image={3} />);
    const img = image(container);
    expect(img.getAttribute("src")).toBe("/products.webp");
    expect(img.getAttribute("srcset")).toBeNull();
    // The crop into the sheet is a transform, so the sheet keeps its own box.
    expect(img.style.transform).toContain("translate(-75%");
  });

  it("uses the sheet it was given", () => {
    const { container } = render(<Photo image={0} sheet="studio" />);
    expect(image(container).getAttribute("src")).toBe("/studio.webp");
  });
});
