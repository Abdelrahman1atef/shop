import {
  fetchProductDetails,
  languageOf,
} from "@shop/shared/state/catalog";
import type { ProductDetailsDataSource } from "../product_details_data_source";
import type { ProductDetails } from "../../model/responses/product_details";

/**
 * The product page, read from the API: the product itself, and the same category's newest
 * listings for "you may also like". A product the API does not serve answers no product, which
 * the page already renders as its own unavailable case rather than as a failed screen.
 */
export class ProductDetailsRemoteDataSource implements ProductDetailsDataSource {
  constructor(private readonly language: () => string) {}

  async load(id: string, relatedLimit: number): Promise<ProductDetails> {
    const answer = await fetchProductDetails(
      id,
      languageOf(this.language()),
      relatedLimit,
    );
    if (answer.isErr()) throw new Error(answer.error.message);
    return answer.value;
  }
}
