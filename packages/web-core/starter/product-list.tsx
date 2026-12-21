import { useResource } from "../src/react/use_resource";
import { cacheKey } from "../src/cache/query_cache";
import { arraySchema, numberSchema, objectSchema, stringSchema } from "../src/http/schema";
import { imageAttributes } from "../src/images/element";
import { err, ok } from "../src/result/result";
import { cache, client } from "./app.client";
import { formatters } from "./app.config";

const productSchema = objectSchema({
  id: stringSchema(),
  name: stringSchema(),
  image: stringSchema(),
  width: numberSchema(),
  height: numberSchema(),
  priceMinor: numberSchema(),
});

type Product = { id: string; name: string; image: string; width: number; height: number; priceMinor: number };

/**
 * A list that reads through the cache: a second visit paints immediately, a
 * stale copy refreshes behind the reader, and leaving the route aborts the
 * request that is no longer wanted.
 */
export function ProductList({ category }: { category?: string }) {
  const resource = useResource<Product[]>({
    cache,
    cacheKey: cacheKey("catalog", category),
    load: async (signal) => {
      const response = await client.get("products", arraySchema(productSchema), {
        query: { category },
        signal,
      });
      return response.ok ? ok(response.value.data) : err(response.error);
    },
  });

  if (resource.status === "loading") return <p>Loading…</p>;
  if (resource.status === "error") return <p role="alert">Could not load products ({resource.failure?.code}).</p>;

  return (
    <ul>
      {(resource.data ?? []).map((product) => {
        const image = imageAttributes({
          src: product.image,
          width: product.width,
          height: product.height,
          placeholderColor: "#eeeeee",
        });
        return (
          <li key={product.id}>
            <a href={`/product/${product.id}`} data-prefetch={`/product/${product.id}`}>
              <img
                src={image.src}
                width={image.width}
                height={image.height}
                loading={image.loading}
                decoding={image.decoding}
                alt=""
              />
              <span>{product.name}</span>
              <span>{formatters.money(product.priceMinor)}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
