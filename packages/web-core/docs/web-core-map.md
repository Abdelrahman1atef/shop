# Where each point lives

Every topic from the two outlines, mapped to the file and symbol in this package
that implements it. No entry points at a file that does not exist.

**Status**

- **covered** — the package implements it and a test proves it.
- **partial** — the mechanism is here; the business rule belongs to the consumer.
- **consumer** — nothing here, deliberately: it needs a server, a domain model or
  copy that a base cannot own.

**Counts:** 69 points. Covered 17, partial 25, consumer 27.

---

## Part 1 — Execution and control flow (4)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 1 | Types, expressions, statements; `===`, `?.`, `??` | `tsconfig.json` (strict), `src/result/result.ts` (`Result` as a discriminated union), guard `WEB-CORE-05` | partial | "Strict TypeScript plus a Result union: the compiler forces the failure branch to be handled, and a guard fails the build on a blanket `any`." |
| 2 | Scope, closures, `this` | `src/state/store.ts` (`createStore` closes over `value` and `listeners`), `src/http/client.ts` (per-request closure over the abort controller) | partial | "State and request scope are closures; there is no `this` in the package's own code, which is why a method can be passed as a callback without losing its context." |
| 3 | Single-threaded event loop, microtasks before macrotasks | `src/http/client.ts` (`execute` awaits `sleep` between attempts), `src/cache/query_cache.ts` (`readThrough` returns the stale copy and revalidates behind the caller) | partial | "Every wait is awaited, never blocked on; a stale read answers from memory and refreshes in a promise, so the main thread is never held." |
| 4 | Functional and modular patterns | `src/index.ts` (one public surface per layer), `src/guards/scan.ts` (import boundaries are checkable) | partial | "Layers depend inward only: cache uses result and http, nothing in the package imports a feature or an app." |

## Part 2 — State and data logic (4)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 5 | Local vs shared state, immutability | `src/state/store.ts` (`createStore`, `select`, optional `freeze`), `src/state/ui_state.ts` (`createUiStore`, `createPanelStore`) | covered | "Two factories on purpose: a modal flag cannot be written into the catalogue store because ephemeral state has its own type and no persistence." |
| 6 | Derived / computed state | `src/state/derived.ts` (`derived`, `derivedFrom`, `createMemo`, `deriveTotals`) | covered | "Totals are computed from lines in integer minor units; nothing stores a second copy that can drift." |
| 7 | Server state and caching | `src/cache/query_cache.ts` (`readThrough`, `revalidate`, `optimistic`), `src/cache/pagination.ts` (`createCursorReader`, `createOffsetReader`) | covered | "Read-through with TTL, stale-while-revalidate, one in-flight request per key, and an optimistic write that rolls back when the server refuses." |
| 8 | Persistence layers | `src/cache/persistence.ts` (memory, localStorage, IndexedDB), `src/state/policy.ts` (where each kind of state may live) | partial | "Three adapters behind one interface, and a policy table that says a credential lives on the server, never in any browser store; cookies are the server's to set, so there is no cookie helper here." |

## Part 3 — UI and DOM logic (5)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 9 | Declarative vs imperative rendering | `src/react/use_store.ts`, `src/react/use_resource.ts`, `src/react/error_boundary.tsx` | partial | "Components describe a state; the only imperative code is the abort and the subscription cleanup, which are lifecycle, not rendering." |
| 10 | Component contracts | `src/form/form_controller.ts` (logic) vs `src/react/use_form.ts` (binding), `src/react/use_resource.ts` | partial | "The controller has no React import and the hook has no logic: the same form logic is tested without a renderer." |
| 11 | Event mechanics, keyboard and focus | `src/delivery/prefetch.ts` (`delegatePrefetch`), `src/react/focus.ts` (`trapTabKey`, `useFocusTrap`, `activateOnKey`) | partial | "One delegated listener covers a list that grows, and the focus trap wraps Tab at the edges and restores focus on close." |
| 12 | Form and validation logic | `src/form/form_controller.ts` (`createForm`), `src/react/use_form.ts` | covered | "Schema validation, async uniqueness with the previous check cancelled, a submit lock, and server issues mapped back onto the fields." |
| 13 | Routing and URL as state | `src/url/url_state.ts` (`readUrlState`, `writeUrlState`, `createUrlState`, `historyModeFor`), `src/react/use_url_state.ts` | covered | "Filters, sort and page are in the address bar with a canonical form; a filter pushes history, typing in search replaces it." |

## Part 4 — Rendering and delivery (3)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 14 | Rendering strategies (CSR, SSR, SSG, ISR, streaming, hydration) | nothing | consumer | "The base is strategy-neutral: no module reads `window` at import time and the transport and history are injectable, so an SSR host can use it. Which strategy a project picks is the project's decision." |
| 15 | Critical rendering path | `src/images/element.ts` (`imageAttributes`, `reserveBox`) | partial | "Every image carries width and height so the box is reserved before the bytes arrive; there is no reflow instrumentation, which is a browser measurement rather than a library feature." |
| 16 | Loading and code splitting | `src/delivery/split.ts` (`rememberModule`, `createRouteLoaders`), `src/react/lazy_route.tsx` (`createLazyRoute`) | partial | "Routes are loaders that download once; gzip and Brotli are the host's configuration, not something a library can turn on." |

## Part 5 — Networking and concurrency (3)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 17 | Request/response, transport, retries, timeouts, cancellation | `src/http/client.ts`, `src/http/retry.ts`, `src/http/dedupe.ts`, `src/http/transport.ts` | covered | "GET-only retries with Retry-After honoured, a timeout as its own code, abort through the caller's signal, and one request per key in flight." |
| 18 | Data contracts, runtime schema validation | `src/http/schema.ts`, validation inside `createHttpClient` | partial | "Every response is parsed before anyone sees it, with zod's own shape so a project's schemas drop in; GraphQL and a BFF are the consumer's choice." |
| 19 | Real-time channels (polling, SSE, WebSocket, reconnect) | nothing | consumer | "Not in this base. A realtime layer needs reconnect and backoff policy that differs per project, and I would build it as a separate module rather than guess here." |

## Part 6 — Boundaries, security, observability (3)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 20 | Trust boundaries (URL, storage, responses; XSS, CSRF, CSP, CORS) | `src/url/url_state.ts` (typed parse, enum allow-list), `src/cache/persistence.ts` (`isSensitiveKey`), `src/trust/totals.ts`, guards `WEB-CORE-02/03/04`, `src/state/policy.ts` | partial | "A URL value outside its allow-list falls back to the default, a secret-shaped storage key is refused, and raw HTML is a guard failure; CSP and CORS are response headers the server owns." |
| 21 | Error handling and resilience | `src/result/result.ts`, `src/result/failure.ts`, `src/react/error_boundary.tsx`, `src/trust/intent.ts` (`retrySafe`) | covered | "Failures are values with a code, a boundary shows a way out instead of a blank page, and a retry reuses the same intent id so it cannot create a second order." |
| 22 | Testing and telemetry (CWV) | `tests/` (15 files), `src/telemetry/vitals.ts` (`createVitalsReporter`, `observeVitals`, `rateMetric`) | partial | "The package is tested at the unit and component level; LCP, INP and CLS are rated against the published thresholds, and an end-to-end harness is the project's to add." |

## Part 7 — Catalog, discovery, merchandising (7)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 1 | Category tree and taxonomy resolution | nothing | consumer | "The tree is a domain model; the base gives it a cache and a paginated reader and stops there." |
| 2 | Faceted filtering, multi-select serialisation | `src/url/url_state.ts` (`kind: "csv"`, `writeUrlState`) | covered | "A multi-select is one comma-separated parameter, parsed into an array, dropped when empty, and stable in order." |
| 3 | Sort rules and deterministic pagination | `src/url/url_state.ts` (`kind: "enum"` for sort), `src/cache/pagination.ts` | covered | "Sort is an allow-listed enum in the URL; each page is its own cache entry so going back is free." |
| 4 | Instant search, debounce, stale-request cancellation | `src/util/debounce.ts`, `src/http/dedupe.ts`, `src/react/use_resource.ts` | partial | "Typing is debounced with a flush for Enter, a superseded request is aborted, and typo tolerance is the search server's job." |
| 5 | Search empty state and fallback rules | nothing | consumer | "Empty-state copy and what to recommend instead are product decisions." |
| 6 | Localized currency, tax-inclusive vs exclusive | `src/config/formatters.ts` (`createFormatters`, `money`, `parseMinorUnits`) | partial | "Money is integer minor units formatted through Intl, with the digit shape chosen by config; whether the shown price includes tax is a policy the consumer sets." |
| 7 | Promotional badge priority and stackability | nothing | consumer | "Which badge wins is a merchandising rule, not a rendering one." |

## Part 8 — Product detail and variant matrix (7)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 8 | SKU variant matrix resolution | nothing | consumer | "Resolving options into a SKU is domain logic over the catalogue; the base has no catalogue." |
| 9 | Out-of-stock and invalid option cross-disabling | nothing | consumer | "It follows from the matrix: a size is disabled because the combination it would produce has no stock." |
| 10 | Selected variant synced with URL and history | `src/url/url_state.ts`, `src/react/use_url_state.ts`, `historyModeFor` | covered | "The selection is URL state, so a reload keeps it, the link shares it and the back button walks the choices." |
| 11 | Dynamic price, compare-at, tier pricing | `src/state/derived.ts` (`deriveTotals`) | partial | "Totals are derived in minor units from the lines; tiers and compare-at are pricing rules the server owns." |
| 12 | Stock status thresholds | nothing | consumer | "In stock, low, backorder and preorder are thresholds on the domain model." |
| 13 | Media gallery bound per variant | `src/images/pipeline.ts`, `src/images/element.ts` | partial | "The pipeline produces the sizes and the attributes that reserve the box; which media belongs to which variant is data." |
| 14 | Bundle, kit and add-on compatibility | nothing | consumer | "Compatibility is a rule about products." |

## Part 9 — Cart state, persistence, sync (8)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 15 | Cart line-item identity | nothing | consumer | "Identity is sku plus options plus note, which is the cart's model; the base gives it a cache key builder and optimistic writes." |
| 16 | Quantity clamping (min, max, live stock) | nothing | consumer | "The clamp needs live stock, so it belongs where the stock is read." |
| 17 | Guest cart persistence and merge | `src/cache/persistence.ts`, `src/state/policy.ts` | partial | "A guest cart can persist through the localStorage adapter, and the policy says it must not carry personal data; merging on sign-in is the cart's rule." |
| 18 | Cross-tab cart synchronisation | nothing | consumer | "Not here. It needs a channel and a merge rule, and guessing either would be worse than leaving it out." |
| 19 | Optimistic cart updates with rollback | `src/cache/query_cache.ts` (`optimistic`) | covered | "The write lands in the cache immediately, and a refusal puts the previous value back before anyone acts on the lie." |
| 20 | Promo code and discount eligibility | nothing | consumer | "Eligibility is a server rule; the client shows the server's answer." |
| 21 | Free-shipping threshold progress | `src/state/derived.ts` (`deriveTotals`) | partial | "The subtotal is derived in minor units, so a progress bar has an honest number to compare against." |
| 22 | Price-change and stock-drop reconciliation on reload | `src/cache/query_cache.ts` (`revalidate`), `src/result/failure.ts` (`conflict`) | partial | "A reload revalidates, and a stale write comes back as a conflict rather than being applied." |

## Part 10 — Checkout state machine and pricing authority (8)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 23 | Multi-step checkout state machine and step guards | nothing | consumer | "The store is the substrate for a state machine, but the steps and their guards are the checkout's own model." |
| 24 | Client preview vs server-authoritative totals | `src/trust/totals.ts` (`assertServerTotals`), `src/config/formatters.ts` | covered | "The preview is a display; the server's total is the number, and a drift comes back as a conflict, not as a silent difference." |
| 25 | Address validation, autocomplete, saved addresses | nothing | consumer | "Validation is regional and the data is personal; the policy keeps it in memory and out of the URL and any store." |
| 26 | Shipping eligibility, zone rates, ETA | nothing | consumer | "Zones and rates are a server calculation." |
| 27 | Tax and VAT recalculation | nothing | consumer | "A tax engine belongs on the server, where the rules and the rates live." |
| 28 | Guest checkout vs sign-in handoff | nothing | consumer | "It is a product flow, and it depends on how the project authenticates." |
| 29 | Inventory reservation and countdown | `src/trust/intent.ts` (`unknownOutcome`) | consumer | "The reservation is the server's; the client's job is to not send a second order while the first is unknown, which the intent id covers." |
| 30 | COD fee and eligibility | nothing | consumer | "A payment-method rule." |

## Part 11 — Payment flow and order integrity (7)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 31 | Payment method selection and conditional field schemas | `src/form/form_controller.ts`, `src/http/schema.ts` | partial | "A schema per method is a schema swap in the form controller; the methods themselves are the project's." |
| 32 | Hosted fields and tokenization boundary | `src/state/policy.ts` (`credentials`), guard `WEB-CORE-02` | partial | "Card data never enters app state, by policy and by a guard; the fields themselves are the provider's iframe." |
| 33 | Idempotency key lifecycle per attempt | `src/trust/intent.ts` (`createIntentStore`, `current`, `rotate`, `clear`) | covered | "One id per attempt, kept in sessionStorage so a redirect and reload reuse it, rotated only when the attempt is finished." |
| 34 | Double-submit locking and in-flight recovery | `src/form/form_controller.ts` (`submit` guard), `src/trust/intent.ts` (`retrySafe`) | covered | "The controller refuses a second submit while one is in flight, and the id makes a recovery ask about the same attempt instead of starting a new one." |
| 35 | Redirect, 3DS and wallet callback reconciliation | nothing | consumer | "The callback route is the project's; the intent store is the piece that makes the reconciliation possible." |
| 36 | Payment state transitions | nothing | consumer | "Pending, authorised, declined and failed are the provider's states, mirrored by the server." |
| 37 | Order confirmation snapshot immutability | `src/state/store.ts` (`freeze`), `src/state/policy.ts` (`optimisticValue`) | partial | "A frozen store value cannot be edited in place, and an optimistic value may not be persisted; the snapshot itself is the server's record." |

## Part 12 — Account and post-purchase (6)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 38 | Order history filtering and status timeline | `src/url/url_state.ts`, `src/cache/pagination.ts` | partial | "The filter and the page are URL state and each page is cached; the status mapping is the order model's." |
| 39 | Cancellation window and eligibility | nothing | consumer | "A time rule against the server's clock." |
| 40 | Return, exchange, refund item rules | nothing | consumer | "Item-level quantities and refund rules are domain logic." |
| 41 | Reorder with revalidation | `src/cache/query_cache.ts` (`revalidate`), `src/result/failure.ts` (`conflict`) | partial | "A reorder re-reads the product before adding it, and a discontinued line comes back as a conflict to show, not as a silent substitution." |
| 42 | Wishlist sync and move-to-cart | nothing | consumer | "A list is a domain model; the base would give it a cache key and a persistence adapter." |
| 43 | Back-in-stock and price-drop subscriptions | nothing | consumer | "A server subscription with a notification channel." |

## Part 13 — Trust, compliance, analytics (4)

| # | Point | Where it lives | Status | If asked |
|---|-------|----------------|--------|----------|
| 44 | Price and discount tampering defence | `src/trust/totals.ts` (`findClientPricing`, `rejectClientPricing`, `stripClientPricing`, `assertServerTotals`) | covered | "A payload that carries a client-computed price is rejected by name, and the total that is confirmed is the server's." |
| 45 | Consent gating for analytics | `src/telemetry/events.ts` (`consent`) | covered | "Consent is asked on every send, so a revoked consent stops the next event rather than the next session." |
| 46 | De-duplicated funnel events | `src/telemetry/events.ts` (`funnel`, `FUNNEL_STEPS`) | covered | "A step is counted once per session and a repeated event inside the window is dropped, so a re-render cannot inflate the funnel." |
| 47 | Bot and abuse throttling on promo, login, checkout | `src/form/form_controller.ts` (submit lock), `src/http/retry.ts` (`RETRY_AFTER_CEILING_MS`) | consumer | "Throttling is enforced on the server; the client offers a submit lock and obeys Retry-After instead of hammering." |

---

## What a consumer must supply

Anything that needs a real server, a domain model or copy:

- endpoints, response schemas, and the error envelope if the API has one;
- authentication, session cookies, CSRF tokens;
- the catalogue, variants, stock, pricing tiers, discounts, tax and shipping;
- payment provider fields and the redirect and 3DS callback routes;
- the order state machine and its transitions;
- translations, copy, the locale list and the digit shape per locale;
- the rendering strategy and the CDN's compression and cache headers.

## The gaps in this base, ranked by what they cost

1. **A realtime channel** (SSE or WebSocket with reconnect and backoff). Nothing
   in the base covers it, and any app with live stock or order status needs it.
2. **A checkout state machine.** The store can host one; there is no step model
   with guards, so every project rebuilds it.
3. **Cross-tab synchronisation.** A cart in two tabs is a real bug and there is
   no `BroadcastChannel` bridge here.
4. **An end-to-end harness.** The unit and component suite is real; a browser
   journey with real Core Web Vitals numbers is not.
5. **A cookie helper for the one legal case** (a language preference), with
   `SameSite` spelled out, so nobody reaches for localStorage instead.
