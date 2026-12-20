/**
 * Catalog endpoints. The repository in this repo has no backend yet; these
 * follow the /api/v1 REST convention recorded in .agents/rules/api and are
 * placeholders until the Laravel operations are approved.
 */
export const catalogEndpoints = {
  products: "/products",
  product: (id: string) => "/products/" + encodeURIComponent(id),
  related: (id: string) => "/products/" + encodeURIComponent(id) + "/related",
} as const;
