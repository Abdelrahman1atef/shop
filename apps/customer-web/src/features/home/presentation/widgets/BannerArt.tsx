import { bannerArt } from "@shop/shared/domain/content";
import type { Banner } from "@shop/shared/domain/shop";

export function BannerImage({ banner }: { banner: Banner }) {
  return (
    <img
      className={banner.image ? "backdrop custom-banner" : "backdrop"}
      src={banner.image ?? bannerArt(banner.id)}
      alt=""
      width={banner.photos?.width}
      height={banner.photos?.height}
      fetchPriority="high"
      decoding="async"
    />
  );
}
