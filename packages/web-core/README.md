# @shop/web-core

A web base to start a project from: transport, cache, state, URL, forms, images,
delivery, trust and telemetry, with the guards that keep them honest.

It carries no product of its own. No shop type, no currency, no locale, no copy,
no digit shape: every one of those is configuration the consumer supplies. The
same source runs a storefront, an admin panel or a marketing site.

**Status:** 15 test files, 158 tests, `tsc --noEmit` clean, guard scan clean.
Read `docs/web-core-map.md` for what it does and does not cover.

## Use it

Two ways, both real:

1. **Copy the starter.** `starter/` is a working shell. Copy it into a new app,
   change `starter/app.config.ts`, and you have a routed, cached, validated page.
2. **Import the layers you want.** The package exports every layer on its own;
   a project that already has a client can take only the form controller, the
   URL adapter and the guards.

```ts
import { createCoreConfig, createFormatters } from "@shop/web-core";
import { createHttpClient, objectSchema, stringSchema } from "@shop/web-core";
import { createQueryCache, createLocalStoragePersistence } from "@shop/web-core";

const config = createCoreConfig({
  app: { name: "Storefront", storagePrefix: "storefront" },
  languages: {
    en: { locale: "en-US", direction: "ltr", digits: "locale" },
    ar: { locale: "ar-EG", direction: "rtl", digits: "arabic-indic" },
  },
  defaultLanguage: "en",
  currency: "USD",
  api: { baseUrl: "/api/v1" },
});

const client = createHttpClient({ config });
const cache = createQueryCache({ persistence: createLocalStoragePersistence("storefront") });
const money = createFormatters(config, "ar");

const product = objectSchema({ id: stringSchema(), name: stringSchema() });
const result = await client.get("products/12", product);
if (result.ok) console.info(result.value.data.name, money.money(1999));
```

## The layers

### Result, not exceptions

`src/result/` — `ok`, `err`, `fold`, `combine`, `partition`, and one `Failure`
shape with a stable code, an HTTP status, a request id and field issues. Screens
render `failureMessageKey(code)` through their own translations, so a library's
English wording never reaches an Arabic screen.

### Network

`src/http/` — one typed client. Runtime schema check on every response, typed
failures instead of throws, timeouts, bounded retries (idempotent requests only,
for network/429/503), `Retry-After` honoured past the backoff ceiling,
`AbortController` cancellation, in-flight de-duplication with per-caller
cancellation, and ETag / If-Match / Idempotency-Key / X-Request-ID / Location
preserved into `meta`.

```ts
const response = await client.get("orders/9", orderSchema, { ifMatch: etag });
if (response.ok) console.info(response.value.data, response.value.meta.requestId);
```

Schemas are structural: `safeParse` returning `success` / `data` / `error.issues`.
That is zod's own shape, so a zod schema is passed straight in with no adapter,
and the package carries no validator dependency. `tests/zod_interop.test.ts`
proves it against the real library.

### Cache

`src/cache/` — read-through with TTL and stale-while-revalidate, one request per
key in flight, invalidation by key or prefix, optimistic writes with rollback,
cursor and offset pagination, and persistence behind a four-method interface
(memory, localStorage, IndexedDB). A key that looks like a secret is refused
before anything is written; a broken store degrades to memory.

### State

`src/state/` — immutable store with selectors, derived values computed rather
than duplicated, ephemeral UI state in its own factory, and the policy table as
code: what may live in the URL, memory, sessionStorage, localStorage, IndexedDB
or only on the server. `assertHome("credentials", "local")` throws.

### URL as state

`src/url/` — filters, sort and page parsed and serialised with a spec: typed
values, defaults dropped so a link stays canonical, parameters the module does
not own preserved, and a history rule (a filter pushes, typing in search
replaces).

### Forms

`src/form/` — framework-free controller: schema validation, field errors as
translation keys, async uniqueness with the previous check cancelled, dirty and
touching, a submit lock, and the server's field issues mapped back onto the
fields that caused them.

### Delivery

`src/delivery/` — remembered module loaders and route tables (so the admin chunk
is not in the storefront bundle), prefetch on pointer/focus intent with data
saver respected, delegated prefetch for a list that grows, and resource hints.

### Images

`src/images/` — plan the sizes the UI uses, downscale to a cap, encode once at
upload through an injectable encoder, and emit `srcset`/`sizes` with width and
height, lazy below the fold, async decoding and a placeholder that costs bytes.

### Trust

`src/trust/` — one immutable intent id per attempt, reused across retries and
across a reload, `retrySafe` that refuses to run without one, server-total
verification, and a scan for pricing fields a client should not be sending.

### Telemetry

`src/telemetry/` — consent checked on every send, de-duplicated funnel events
once per session, and Core Web Vitals rated against the published thresholds.

### Guards

`src/guards/` — six forbidden patterns a machine can catch (direct `fetch`
outside the http layer, credential-shaped storage keys, raw HTML injection,
dynamic evaluation, blanket `any`, console noise), each tied to the rule it comes
from, each proven by a fixture that must fail. `npm run guards` scans this
package's own source.

### React bindings

`src/react/` — `useStore`, `useResource`, `useForm`, `useUrlState`, an
`ErrorBoundary`, `createLazyRoute`, and focus helpers. React is an optional peer:
the layers above work without it.

## Conventions

- Money is integer minor units everywhere. One module divides by the currency
  scale, and it is the formatter. `parseMinorUnits` never multiplies a float.
- Errors are values. A thrown error at a boundary becomes a `Failure` in
  `toFailure` and nowhere else.
- A selector returns a stable reference or a primitive.
- Nothing reads `window` at module scope; the URL adapter and the transport are
  injectable so a test or a server render can supply its own.
- The digit shape is chosen in one place, through Intl's `numberingSystem`.
- A date is read as a wall clock in a named zone (`wallClockParts`), never in the
  device's zone and never by constructing a `DateTimeFormat` at the call site: an
  instant stored at 02:30 UTC is still the previous day in Los Angeles, and the
  zone that decides which day is a decision, not a default.

## Test it

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest, 15 files
npm run guards      # forbidden-pattern scan of src
npm run build       # typecheck + guards
```

From the repository root, `npx vitest run packages/web-core` runs the same suite.

## What the tests caught

Five defects found by writing the test before trusting the code. The first two
are the kind that only show up in production, which is why they are written down
here rather than in a commit message nobody opens again.

1. **A shared in-flight request inherited the first caller's signal.** Two
   screens asked for the same resource, one left the route, and the request the
   other screen was still waiting for was aborted with it. The shared request now
   runs on its own controller and each caller detaches separately
   (`src/http/dedupe.ts`, `src/http/client.ts`).
2. **The focus trap decided visibility from `offsetParent`.** That property is
   null anywhere without layout, so the trap saw no focusable elements and would
   have held the reader on the container. It now filters on `disabled`, `hidden`
   and `aria-hidden` (`src/react/focus.ts`).
3. **Forcing a digit set by rewriting the string left the locale's separators
   behind**, producing Latin digits with an Arabic thousands separator. The
   formatter now sets Intl's `numberingSystem`, so digits and separators agree
   (`src/config/formatters.ts`).
4. **A transport that ignores its abort signal could hang a request forever.** A
   polyfill, a stub or a wrapper that drops the signal froze the caller. The
   client races the transport against its own abort (`src/http/client.ts`).
5. **The schema helper could not express "required"**: an empty string passed a
   string schema, which a form test exposed. `stringSchema` takes `minLength`,
   `maxLength` and `pattern` (`src/http/schema.ts`).

## Move it to its own repository

The package has no dependency on this repo: no `@shop/*` import, no alias, no
root config. To lift it out:

1. Copy `packages/web-core` to the new repository.
2. Rename `@shop/web-core` in `package.json`.
3. Add `react` as a peer dependency (already declared) and a bundler, if the new
   project does not have one.

## What a consumer must supply

Anything that needs a real server stays out of this package, by design:

- the endpoints, their schemas, and the error envelope (if the API has one);
- authentication and session cookies (the browser must never hold a token this
  package could store);
- stock, pricing rules, discounts, tax and shipping (the client verifies the
  server's total, it never computes one);
- payment provider fields (hosted by the PSP, so card data never enters app
  state);
- the rendering strategy (CSR, SSR, SSG) and the CDN's compression settings;
- translations, copy and the locale list.
