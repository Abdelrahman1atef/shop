import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { BannersDataSource } from "../banners_data_source";
import type { BannersList } from "../../model/responses/banners";
import { bannersEndpoints } from "./endpoints";

/** Network implementation; the local demo store is active in this build. */
export class BannersRemoteDataSource implements BannersDataSource {
  constructor(private readonly api: ApiConsumer) {}

  list(): BannersList {
    void this.api.get(Object.values(bannersEndpoints)[0] as string, z.unknown());
    throw new Error("banners API is not configured in this build.");
  }
}
