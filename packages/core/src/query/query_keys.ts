const root = ["shop"] as const;

export const queryKeys = {
  catalog: {
    all: [...root, "catalog"] as const,
    list: (scope: string) => [...root, "catalog", scope] as const,
    product: (id: string) => [...root, "catalog", "product", id] as const,
  },
  cart: { lines: () => [...root, "cart"] as const },
  checkout: { zones: () => [...root, "checkout", "zones"] as const },
  orders: {
    list: (scope: string) => [...root, "orders", scope] as const,
    detail: (id: string) => [...root, "orders", id] as const,
  },
  products: {
    list: (role: string, scope: string) =>
      [...root, "products", role, scope] as const,
    editor: (id: string) => [...root, "products", "editor", id] as const,
  },
  categories: { list: () => [...root, "categories"] as const },
  reviews: { queue: (kind: string) => [...root, "reviews", kind] as const },
  accounting: { report: (role: string, scope: string) => [...root, "accounting", role, scope] as const },
  deliveryZones: { list: () => [...root, "delivery-zones"] as const },
  banners: { list: () => [...root, "banners"] as const },
  storePages: { page: (id: string, language: string) => [...root, "store-pages", id, language] as const },
  settings: { store: () => [...root, "settings"] as const },
  marketPreview: { snapshot: () => [...root, "market-preview"] as const },
} as const;
