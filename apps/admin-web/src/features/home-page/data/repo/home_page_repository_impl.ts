import { err, ok, type MaybeAsyncResult } from "@shop/core/result/result";
import { toFailure } from "@shop/core/result/error_handler";
import type { HomePageDataSource } from "../data_source/home_page_data_source";
import type { HomePageList } from "../model/responses/home_sections";
import type { HomePageRepository } from "./home_page_repository";

export class HomePageRepositoryImpl implements HomePageRepository {
  constructor(private readonly source: HomePageDataSource) {}

  list(): MaybeAsyncResult<HomePageList> {
    try {
      return ok(this.source.list());
    } catch (error) {
      return err(toFailure(error));
    }
  }
}
