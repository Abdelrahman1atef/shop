/** Placeholder REST paths for the future products operations. */
export const productsEndpoints = {
  list: "/products",
  product: (id: string) => "/products/" + encodeURIComponent(id),
  review: (id: string) => "/products/" + encodeURIComponent(id) + "/review",
  visibility: (id: string) => "/products/" + encodeURIComponent(id) + "/visibility",
} as const;
