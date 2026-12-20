import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { CategoriesDataSource } from "../categories_data_source";
import type { CategoriesList } from "../../model/responses/categories";
import { categoriesEndpoints } from "./endpoints";

/** Network implementation; the local demo store is active in this build. */
export class CategoriesRemoteDataSource implements CategoriesDataSource {
  constructor(private readonly api: ApiConsumer) {}

  list(): CategoriesList {
    void this.api.get(Object.values(categoriesEndpoints)[0] as string, z.unknown());
    throw new Error("categories API is not configured in this build.");
  }
}
