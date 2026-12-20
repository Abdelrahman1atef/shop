import type { MaybeAsyncResult } from "../../../../core/result/result";
import type { BannersList } from "../model/responses/banners";

export interface BannersRepository {
  list(): MaybeAsyncResult<BannersList>;
}
