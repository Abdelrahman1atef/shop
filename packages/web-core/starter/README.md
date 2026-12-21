# Starter

A working shell wired to the base. Copy this folder into a new project and change
one file.

1. `app.config.ts` is the only file that must change: name, storage prefix,
   languages (locale, direction, digit shape), currency, API base URL and
   timeouts. Everything else reads from it.
2. `app.client.ts` builds the singletons: one HTTP client, one cache with a
   persistence adapter, one intent store, one telemetry sink.
3. `product-list.tsx` shows the read path: cache key, typed request, runtime
   schema, image attributes that reserve the box.
4. `checkout-form.tsx` shows the write path: schema validation, one intent id
   per attempt, no client price in the payload, the server's total replacing the
   preview before confirmation.
5. `main.tsx` is the shell: one error boundary, one lazy route, vitals wired to
   telemetry.

Nothing here imports a shop type or a shop word. The starter's product is a
placeholder; replace the schema and the endpoints and it is your app.
