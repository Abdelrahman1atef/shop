import { err, ok, type MaybeAsyncResult } from "../../../../core/result/result";
import { toFailure } from "../../../../core/result/error_handler";
import type { BannersDataSource } from "../data_source/banners_data_source";
import type { BannersList } from "../model/responses/banners";
import type { BannersRepository } from "./banners_repository";

export class BannersRepositoryImpl implements BannersRepository {
  constructor(private readonly source: BannersDataSource) {}

  list(): MaybeAsyncResult<BannersList> {
    try {
      return ok(this.source.list());
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
