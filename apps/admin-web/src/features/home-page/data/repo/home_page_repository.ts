import type { MaybeAsyncResult } from "@shop/core/result/result";
import type { HomePageList } from "../model/responses/home_sections";

export interface HomePageRepository {
  list(): MaybeAsyncResult<HomePageList>;
}
