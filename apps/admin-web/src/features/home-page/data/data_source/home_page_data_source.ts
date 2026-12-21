import type { HomePageList } from "../model/responses/home_sections";

export interface HomePageDataSource {
  list(): HomePageList;
}
