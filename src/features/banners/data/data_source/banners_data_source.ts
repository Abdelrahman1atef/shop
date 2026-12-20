import type { BannersList } from "../model/responses/banners";

export interface BannersDataSource {
  list(): BannersList;
}
