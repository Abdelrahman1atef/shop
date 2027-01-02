import {
  fetchProductDetails,
  languageOf,
} from "@shop/shared/state/catalog";
import { store } from "@shop/shared/data/shop_storage";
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
    /*
     * The sellers this read named, in the store's own book: the product page prints a seller's
     * name, its preparation time and its return window, and every one of those is resolved
     * through `supplierById` against the book. The catalogue carries them with each offer, so
     * this is the read that fills it rather than a supplier read of its own.
     */
    /*
     * The store holds the grid's card for this product - one offer, the cheapest seller's. The
     * page can show every seller's offer, so the store is given the same record: otherwise a
     * buyer who picks the second seller gets a cart that refuses the line they can see.
     */
    if (answer.value.product) {
      try {
        store.send({ type: "product", product: answer.value.product }, store.snapshot());
      } catch {
        /* a store that is not ready keeps its record; the page still renders from the read */
      }
    }
    if (answer.value.suppliers?.length) {
      try {
        store.send({ type: "suppliers", rows: answer.value.suppliers }, store.snapshot());
      } catch {
        /* a store that is not ready keeps its book; the page still renders from the read */
      }
    }
    return answer.value;
  }
}
