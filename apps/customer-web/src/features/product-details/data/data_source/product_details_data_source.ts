import type { ProductDetails } from "../model/responses/product_details";

export interface ProductDetailsDataSource {
  load(id: string, relatedLimit: number): ProductDetails | Promise<ProductDetails>;
}
