import { z } from "zod";
import type { ApiConsumer } from "../../../../../core/http/api_consumer";
import type { HomeDataSource } from "../home_data_source";
import type { HomeHighlights } from "../../model/responses/home_highlights";
import { homeEndpoints } from "./endpoints";

/** Network implementation of the home contract; not wired in this build. */
export class HomeRemoteDataSource implements HomeDataSource {
  constructor(private readonly api: ApiConsumer) {}

  highlights(): HomeHighlights {
    void this.api.get(homeEndpoints.highlights, z.unknown());
    throw new Error("Home API is not configured in this build.");
  }
}
