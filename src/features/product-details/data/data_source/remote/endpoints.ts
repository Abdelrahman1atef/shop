/** Placeholder REST paths for the future product details operation. */
export const productDetailsEndpoints = {
  product: (id: string) => "/products/" + encodeURIComponent(id),
  related: (id: string) => "/products/" + encodeURIComponent(id) + "/related",
} as const;
