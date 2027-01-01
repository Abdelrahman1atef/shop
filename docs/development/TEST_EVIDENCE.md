# React storefront prototype verification

## The order write path on the server (2027-01-01)

Branch `feat/orders-write-path` off main `2b764a9`. An order is created through the API,
persisted, read back, and the shelf moves with it, in one transaction and under a row lock. The
storefront is untouched: its catalogue is synthetic and its cart names offer ids the API never
issued, so switching the client is the next slice, together with the catalogue switch.

- `npm run typecheck` exited 0 for the root project, the four packages and the three apps.
  `npm run boundaries` reported 3 apps and 4 packages. `npm run build` built all three apps, and
  `npm run bundle-check`, `npm run app-paths` and `npm run dev:dependency-scan` all passed.
- Suite: 99 files across four shards (`--shard=N/4`), every file passing. New file
  `apps/api/tests/orders.test.ts` (28 tests). `apps/api/tests/foundation.test.ts` went from 16
  to 20, the four new cases covering the idempotency key.
- `npx prisma migrate diff --exit-code` against the migrated database answered "No difference
  detected", so the schema and the migrations agree and this change adds no migration.
- `apps/api/tests/orders.test.ts` (25): the order, its shipment and its line are written and the
  stock and sales count move by the quantity bought; a line's price and name come from the offer
  and not from the request, even when the request carries its own; one order splits into a
  shipment per seller with each seller's own fee; a pack is sold as the pack offer; a pack that
  is not the offer's pack is refused; the address is remembered when asked and the first one
  becomes the default; the order reads back identically and appears in the buyer's list, newest
  first; another customer's order answers 404 exactly as a missing one does; no session answers
  401 and no CSRF header 403; a hidden offer, a missing offer, too many units, two lines that add
  up to too many, a total that is not the server's total, an unknown area, a transfer, a bundle
  line and an empty order are each refused with nothing written; one key twice answers the same
  order and creates one row; one key with two bodies is refused; two sends of one key arriving
  together create one order; a response lost after the order committed is answered with that
  order on the retry, with one order and one stock movement in the database; a key one buyer
  chose and another also sent is refused for the second buyer with no payload of the first
  buyer's order in the answer; the route stops a caller after twenty requests in a minute; and
  two buyers racing for the last unit get one sale and one refusal.
- The lock is proven, not asserted: with `FOR UPDATE` removed from the offer read, the last-unit
  test fails with `[201, 201]` and two order lines; with it, `[201, 422]`, one line, stock 0.
- The lost-response guard is proven the same way: the order route's test stubs the transaction to
  throw once after it commits, and the retry must get the same order back with the stock down by
  one. With the guard's settled-answer replay removed, that test fails (`expected 500 to be
  201`), so the case is not vacuous.
- The idempotency guard itself now holds three rules, each with a test: the key is claimed before
  the command runs, a writing command settles the answer inside its own transaction, and a replay
  compares the caller recorded on the row so one customer's key cannot answer another's request.
  A claim left by a dead process is reclaimed after a minute, which is longer than any command's
  transaction, so a live transaction can never be displaced.
- Local database: the sandbox has no MySQL server binary, so the suite ran on MariaDB 11.4 on
  port 3307, with the repository's migrations applied unchanged (they name
  `utf8mb4_unicode_ci`). CI runs `mysql:8` and is the authority for anything engine-sensitive.
- Not verified: nothing on the client, because nothing on the client changed. No Playwright run
  or viewport capture applies to this branch.

## Auth shell: guest mode to the payment step (2026-12-21)

Branch `feat/auth-shell` off main `fcce622`. A session shell, not authentication: one signed-in
person per app, persisted, with a debug sign-in that needs no credentials and says so.

- `npm run typecheck` exited 0 for the root project and the three workspaces; `npm run
  boundaries` and `npm run build` passed, and `npm run bundle-check`, `npm run app-paths` and
  `npm run dev:dependency-scan` were not re-run for this branch (the build was re-run for the
  captures only).
- Suite: 69 files, 453 tests, 0 failed, run in three chunks over one file list because a single
  pass does not fit the tool's 120s limit. Main `fcce622` is 444 tests; this branch adds 9.
- New file `tests/auth-shell.test.tsx` (9): a guest browses, fills the cart and reaches the
  payment step; the wall stops the order and keeps the cart and the typed address mounted; the
  order then goes through with the delivery typed before signing in and carries `placedBy`; the
  header's entry point returns the person to the page they left; the account panel signs out;
  the session survives a reload and a damaged record is signed out, a record for another role is
  not this app's session; the admin and supplier gates show no route without a session; the
  Arabic sign-in screen carries no English.
- New files: `packages/shared/src/state/session.ts`, `presentation/widgets/SignInScreen.tsx`,
  `presentation/styles/session.css`, `apps/customer-web/src/views/SignInRouteView.tsx`.
  Changed: the storefront header and account panel, both staff app roots (the gate), the
  workspace shell (identity and sign out), the checkout view (the guest wall), the order schema
  and the checkout command (`placedBy`), `route_names.ts` and the storefront router.
- Nine existing suites changed only in their mount helper, which now signs in for the app it is
  about to render (`tests/session.ts`); `tests/count-format.test.tsx` sets the role through the
  store instead, because it loads the apps dynamically after pinning `?lang=ar`. No assertion
  was weakened. `tests/setup.ts` signs out before every case, so a suite that needs a session
  asks for one and a test about the gate stays a guest.
- Captures under `/downloads/captures/auth-shell`: the sign-in screen at 1440 and 360, the guest
  prompt at the payment step at 1440 and 360, the signed-in header at 1440 and 360, and the
  admin gate at 1440, all in Arabic against the built preview. The 360 guest prompt is captured
  scrolled to the order summary, where the prompt sits below the delivery form at that width.
- Not a browser matrix: 390 and 768 were not captured, and nothing was checked in Safari or
  Firefox.

## Admin control from A to Z · 2026-12-21

Branch `feat/admin-control` off main `17d1c9a`. The home page composer, the two store policy
pages, the supplier terms and the upload-only photo rule land here.

- `npm run typecheck` exited 0 across the workspaces; `npm run boundaries` reported 3 apps and 2
  packages; `npm run build` built all three apps.
- Suites run green on this branch: shop, management, apps, store-customization, catalog-control,
  purchase, product-details, ui-states, design-pass, home-rows, i18n_keys, architecture,
  spacing-scale, count-format, money-format, theme, storage, migration, demo_install, demo_seed,
  demo_store, demo_store_idb, dates, date-format-guard, content-language, market-preview-data,
  batch6, bundles, bundles-admin, suppliers, lists, lists-ui, scoped-lists, list-empty-states,
  following, kits, buy-again, buy-again-ui, targets-dialogs, paging, pagination, order-labels,
  admin-states, catalog-filters, return-window, admin-control. `tests/dev_server_gate.test.mjs`
  did not run.
- New file `tests/admin-control.test.ts`, 13 tests: row order, hide/rename/resize, a stale save
  refused, category and product picks, reorder, supplier refused, a snapshot that predates the
  composer defaulted, both policy pages including a snapshot that predates them, supplier terms
  and range refusal, and four photo-rule cases.
- New file `tests/return-window.test.tsx`, 3 tests: the product page prints the supplier's own
  `returnWindowDays`, the sentence beside it carries no digits to contradict it, an admin change
  to the window reaches the page, a supplier with no sentence shows none, and the Arabic page
  prints the Arabic sentence with Arabic-Indic digits.
- Five existing tests changed because the rule they relied on changed: fixtures that created a
  product with a bundled sample image now upload one (`tests/photo.ts` is the helper), the two
  sample-grid clicks are gone, and one expectation that the sample grid survives a bad upload now
  checks the field is empty.
- Captures: 26 screenshots of the two new admin screens, the store pages editor, the photo
  refusal, a saved old listing, the composed storefront in both languages at 360 and 1440, and the
  two policy pages, under `/downloads/captures/admin-control` in the run that produced them. Not
  a browser matrix: 390 and 768 were not captured for the new screens.
- Rebased onto `design/one-system` (`5c3306d`). The composer, the suppliers screen and the store
  pages editor now build from `@shop/core/ui`: `Card` for their surfaces, `Button` for every
  action, `Field` for every labelled input, `Checkbox` for the pickers, `Chip` for the row state
  and the picked products, and `ChipToggle` for the page and language tabs. Their own stylesheets
  keep only the local layout, with every spacing value on a token.
- `scripts/check-app-bundles.mjs` used "Shop by category" as a customer-screen marker. The admin
  composer names that row too, so the guard failed on a legitimate bundle. The marker is now
  "Previous slide", the hero carousel's own control, which only the storefront ships. Proof it
  still bites: with the old marker the guard failed on "Shop by category" in the admin and
  supplier bundles; with the new marker it passed; planting a real customer import (the
  storefront's `HeroSection`) in the admin router made it fail on "Previous slide" and "Featured
  collections"; removing the plant and rebuilding made it pass again.
- The row's state chip kept its own line at 360 after the review: the header now wraps before the
  chip does, so "ظاهر" is never split across two lines. Captured at 360, 390 and 1440 in Arabic.
- Two i18n keys were still missing Arabic before the rebase onto `c6f8c55`: "Applied filters" and "Search and filter
  products", both introduced by `design/one-system` in the catalogue toolbar. They are the keys
  that branch is red on, and its follow-up commit carries them. Every key this branch adds has
  Arabic in the bundle its app registers.

## Data model review round · 2026-12-20

Branch `feature/unified-data-model` off main `7ea336f`, parent `8fa2364`; the head is the commit that carries this section. Seven review findings are closed, one of them blocking.

- `npm run verify` exited 0: typecheck for every workspace and the tests, workspace boundaries (3 apps, 2 packages), 163 tests in 19 files with no skips, all three Vite builds, bundle isolation, the `/`, `/admin/`, `/supplier/` path check, and the dependency scan for all three apps.
- Eleven tests were added. Each one was run against a deliberately broken source first and failed there; the break and the failure it produced are listed with the item it covers.
- No existing assertion was weakened. One existing test was renamed and given a stronger setup, listed under changed tests below.
- No browser, viewport, RTL or deployment check ran. Independent acceptance is pending.

### Blocking: a bundle cart could not be paid for

`cartDeliveryFee` took the bundles as an optional fifth argument defaulting to `[]`, and `CheckoutView` called it with four arguments. A bundle line then resolved to no supplier, was skipped, the screen quoted a fee of 0, and `apply` rejected every attempt with "Delivery fee changed. Review the total." The parameter is now required, so the compiler catches every caller, and the view passes `shop.bundles ?? []`.

- New test `charges a bundle cart the fee the order is written with, not the zone fee alone` runs a bundle cart through the checkout screen and asserts the order is placed with the bundle supplier's own fee. Broken source (the view passing `[]` again): `expected 6 to be 7`, because the order was refused.
- `tests/shop.test.ts` passes `added.bundles ?? []` at its one call site; that is a call change, not an assertion change.

### The other six findings

1. **Ready flag.** `let ready = !hasIndexedDb()` derived the flag from a second call while the guard used `const idb`; it is now `!idb`. Covered by the loading test below.
2. **The IndexedDB stand-in.** It now supports a database that will not open (`openFails`), a write whose transaction aborts (`writeFails`), and a database that opens without the store (`storeExists: false`), and it records the stores the upgrade creates. Five tests cover the paths that protect the user's data: a failing write (in memory only, `warning` says "could not be stored"), a failing open (samples usable, `warning` says "could not be read"), a damaged payload (kept under `shop.broken`, `damaged() === "kept"`), the store being created on upgrade, and the session reporting `loading` until the snapshot is in memory. Breaks: ignoring the write rejection, an empty open `catch`, no `createObjectStore`, no `shop.broken` copy, and `current()` always returning success. Each failed its own test (`expected '' to contain 'could not be stored'`, `expected '' to contain 'could not be read'`, `expected [] to deeply equal [ 'snapshots' ]`, `expected undefined to be '{ not a shop'`, `expected 'success' to be 'loading'`).
3. **`PREVIEW_DELIVERED_AT`.** The fixed 2026-12-05 closed an imported delivered order's 14-day window on 19 December, so nothing on an imported delivered order could be returned. A delivered shipment is now dated at import, so the window opens then. The moment of the import is a `now` parameter of `migrate` (defaulting to the real clock), so the "pure and repeatable" promise in its docstring still holds for the same input and the same clock. New test `MIGRATE opens an imported delivered order's return window at import` asserts the delivery is within a minute of the run and that a return dated now is accepted. Broken source (the fixed date restored): `expected 1311753746 to be less than 60000`. New test `MIGRATE dates the import from the clock it is given, so the same input repeats` passes a fixed clock and asserts both the date and that two runs match. Broken source (`new Date()` back inside the function): `expected '2026-12-20T14:28:16.102Z' to be '2026-12-20T09:00:00.000Z'`.
4. **`bundleAvailable`.** The docstring promised "every component is published and in stock" while only stock was read, and `BundleIndex` carried no status, so a rejected primary offer still sold inside a bundle. `BundleIndex.offers` now carries the offer status and `bundleStock` counts an unpublished component as zero. New test `BUNDLE is unavailable when a component is not published, even with stock`. Broken source (status check removed): `expected 5 to be +0`.
5. **`feeSource` on imported shipments.** Every imported shipment was labelled `"supplier"`, so Cairo Dental's imported 2000 claimed a supplier fee the registry does not set, and relabelling it `"zone"` would claim the zone's 8500 instead. The amount stays frozen as it was charged and `feeSource` gains a third value, `"imported"`, for a fee that arrived with a migrated order: it is neither the supplier's current fee nor the zone's. New test `MIGRATE marks an imported fee as imported, not as a supplier or zone fee`. Broken source (the registry's own label restored): `expected 'zone' to be 'imported'`.
6. **First render.** `shop_store.current()` returned the sample snapshot before the stored one was read, so a seeded store flashed the samples. It now returns `loading` until `store.ready()`, which `ShopGate` already renders, and the gate's docstring says so. Covered by `STORAGE reports loading until the stored snapshot is in memory`.
7. **`shop.broken`.** The copy is now awaited, so a store that refuses it is reported instead of failing unseen, and the session carries `damaged: "kept" | "lost" | null`. Admin settings shows it next to the migration queue, in both languages, and says plainly that reading the copy back is a manual step that nothing in the app performs. New test `shows a damaged saved snapshot next to the migration queue in admin settings`. Broken source (panel removed): `Unable to find an element with the text: Damaged saved data`.

### Changed tests

- `STORAGE keeps the snapshot it replaces, so a migration stays reversible` becomes `STORAGE keeps the snapshot it replaces when a send replaces it`. Before: load, send, then assert `shop.previous` holds the loaded snapshot, which the load itself had already written. After: the test deletes `shop.previous` once the load is done and then sends, so the assertion can only pass if the send wrote the copy. Why: the old test could not tell a load-time backup from a send-time backup. Broken source (send no longer keeping the previous snapshot): `SyntaxError: "undefined" is not valid JSON` at the `shop.previous` assertion, because nothing had written that key.
- `tests/bundles.test.ts` `indexOf` gains `status: offer.status` so the fixture matches `BundleIndex`; no assertion changed.
- `tests/migration.test.ts` imports `apply` to run the return through the real command.## Documentation for the marketplace model · 2026-12-20

Branch `docs/kelancare-decisions-and-model`, rebased onto main `45cd887` after the data model
landed. Documentation only: no source, test, style or configuration file was changed.

- The decisions log, the data model, the UI states and the route map were added under
  `docs/design/`; `docs/README.md` and `docs/design/README.md` were added; `README.md`,
  `docs/design/marketplace-preview.md`, `AGENTS.md`,
  `.agents/rules/global/00-global-and-authority.md` and
  `.agents/rules/global/01-agent-workflow.md` were updated.
- What was read before writing: main at `45cd887`, including `domain/`, `data/`,
  `data/migration/`, `state/`, the app routers, `packages/core/src/theme/`,
  `packages/core/src/ui/`, `scripts/` and `START_DEV.bat`. An earlier draft was written while the
  model was still on its branch; after the model merged, every file path and every behaviour the
  documents name was re-read against main, which changed the `feeSource` values, the bundle
  availability rule, the migration's clock, the storage readiness and the `ShopGate` loading case.
- The relative links between the documents and the file paths each document names were checked
  against the tree. The launcher and proxy messages quoted in `README.md` were taken from
  `START_DEV.bat` and `scripts/app_servers.mjs`, not recalled.
- Two review rounds changed the documents: the basis line in each one, the `ScreenState` example
  that would have rendered the empty panel on every success, the `routes.md` rows that claimed a
  supplier-offer comparison and per-supplier order views, the supplier id format and the registry
  check's skip clause, the unconditional force-push rule, the scope note in
  `.agents/rules/global/00-global-and-authority.md`, and the authorship of the two decisions that
  come from the product spec rather than from the code's design.
- No test, build, typecheck, boundary or browser check was run, because no code changed. No claim
  in this entry is a claim about the applications' behaviour.

Two findings are recorded rather than fixed, because fixing them is a code change: the stylesheets
still carry about twenty one-off media-query widths rather than the four the shared shell uses, and
the legacy `owner: "admin"` field still lets an admin create a listing that the model attributes to
Kelancare Supply. Both are written up where they belong.

## Marketplace preview removal · 2026-12-20

Branch `chore/remove-marketplace-preview` off main `e3a90ed`, head `4cb9e30`. The preview routes, screens, strip and links were removed from all three apps; the preview data module stays.

- `npm run typecheck` exited 0 for every workspace and the tests.
- `npm run boundaries` exited 0: 3 apps, 2 packages.
- `npm test` exited 0. All 76 tests passed in 12 files, with no skips. That is the previous 88 minus the 13 preview screen tests, plus the one data-module test moved unchanged to `tests/market-preview-data.test.ts`.
- `npm run build` exited 0 for all three Vite entries. Two existing Lucide module directive warnings remain.
- `npm run bundle-check` exited 0: each app ships only its own screens.
- `npm run app-paths` exited 0: `/`, `/admin/` and `/supplier/` each load their own assets.
- `npm run dev:dependency-scan` exited 0 for all three apps.

No browser, viewport or deployment checks ran; the two removed navigation links sat in flex rows with a gap and no attached separators. Independent acceptance is pending.

## Marketplace design preview · 2026-12-19

> Superseded: the preview routes and screens were removed on 20 December 2026. This section is the record of the checks run against them while they existed; see [the removal note](../design/marketplace-preview.md).

Scope follows the [ten approval screens](../design/marketplace-preview.md) in the approved design plan. Local Windows checks used Node 24.12.0 and the existing Vite, TypeScript and Vitest tools.

- `npm run test:architecture` exited 0. Both ARCH-WEB tests passed. Coverage includes the three entry points, management and core, valid inward dependencies, reverse and cross-application import failures, cycles and the production graph.
- `npm test -- --maxWorkers=1` exited 0. All 77 tests passed in 11 files, with no skips. Eleven marketplace tests cover offers and fees, grouping, configuration identity, stale prices, returns, supplier scope, review, drafts, memberships, reminders, clinic requests, Arabic, storage recovery and sample navigation.
- The first full `npm test` run had four failures from absent draft and feedback fields on fresh samples and one existing admin customization test timeout at five seconds. The fresh sample now initializes both fields. The serial rerun kept the original timeouts and all existing assertions.
- `npm run build` exited 0. TypeScript and all three Vite entries passed. Two existing Lucide module directive warnings remain. Prettier checks passed for all touched source and test files. A targeted scan found no credentials or direct transport in the preview code.

No browser, viewport, live service or deployment checks ran. Layout and keyboard behavior have no browser verification. No Git metadata is present for branch, commit, PR or CI evidence. Local results do not establish independent acceptance.

## Delivery zones, map, saved locations, additional banners and offers · 2026-12-19

- `npm.cmd run test:architecture` exited 0. Both ARCH-WEB checks passed for all three entry points, shared management and core, with inward dependencies, negative reverse and cross-app edges, cycle fixtures and the production import graph.
- `npm.cmd test` exited 0 with all 66 existing tests passing in ten files and no skips. No test files were created or edited. An initial failure identified duplicate accessible names for a popular district and its area-picker entry. The shortcut now identifies the district, city and fee.
- `npm.cmd run build` exited 0 for TypeScript and the Vite multi-page build. The same two Lucide module directive warnings remain.
- In-memory Node and jsdom checks exercised zone creation and fees, a fourth bilingual banner, separated unit and pack discounts, package links, keyboard pin selection, multiple addresses, default selection, stored delivery fee, disabled and renamed districts, parent rates, stale address deletion, supplier submission and approval. Both check runs exited 0.
- Independent read-only review flagged unselectable cities without districts, renamed areas falling back to a different fee, and stale saved addresses across tabs. The city selector, saved-address migration and stale-form recovery were updated. Order snapshots remain unchanged.

No browser, live tile, device GPS or visual layout checks were run. The checkout map uses on-demand OpenStreetMap tiles. The shared local demo uses sample rates and manual address matching. This workspace lacks Git metadata for commit, PR and CI evidence.


## Kelancare branding, checkout, delivery, packs and homepage controls · 2026-12-19

| Local automated check | Result |
| --- | --- |
| `npm.cmd run test:architecture` | Exit 0. Both ARCH-WEB checks passed across three React entry points, management and core, with positive inward import and negative cross-app, reverse import and cycle fixtures. |
| `npm.cmd test` | Exit 0. All 66 tests in 10 files passed with no skips, including architecture and 12 purchase and management regressions. |
| `npm.cmd run build` | TypeScript and the three Vite entry points succeeded. Two existing Lucide module directive warnings remain. |
| Node HTTP requests | HTTP 200 for all three app pages, light and dark logos and marks, SVG favicon and Apple touch icon, checkout delivery module, order details and banner controls. |

Tests cover pack stock shared with singles and variants, historical prices, role-scoped sales projections, receipt sequencing and duplicate rejection, admin and supplier editing, English and Arabic area selection, local address reuse, denied and superseded geolocation, checkout changes in another tab, filtering, banner controls and migration of old samples. The image tests simulate decoding and canvas conversion. Native permission handling, browser layout and visual appearance remain unverified. The owner instructions exclude browser runs.

Read-only independent review identified stale filtered order dialogs, location retry and submission issues, pack discount display, a hidden-banner link and legacy privacy text. These were addressed before the final suite. No external shipping, geocoding, payments or production role enforcement were introduced. This workspace lacks Git metadata and the referenced governance documents, so no commit, PR or CI evidence is available.

## Category and content controls across dashboards · 2026-12-19

- `npm run test:architecture` exited 0. Both ARCH-WEB checks passed, including valid imports, prohibited reverse and cross-app imports, cycle fixtures and the production graph.
- `npm run build` exited 0. TypeScript and Vite passed for all three React entry points with two existing Lucide directive warnings.
- `npm test` exited 0. All 54 tests passed in nine files, including architecture tests, with no skipped tests. The prior supplier navigation assertion now checks the requested access to Store pages while retaining admin-only Settings.
- Node HTTP checks returned 200 for the three entry points and shared page, queue and category modules. CSS direction and common credential marker scans found no matches.

Eight new tests cover the supplier category submission through approval, option templates in both product editors, category routing and renamed listings, bilingual search and storefront content, banner publication, policy rejection feedback, paused and immediate publication, duplicate and stale proposals, existing storage migration, outstanding approvals and recovery after reset. Independent source review identified an old pending-product save bypass after review was disabled and a stale custom-category view on reset. Both were corrected and checked in the full run.

Browser and Playwright runs were excluded by instruction. Visual layout remains unverified. This frontend demo has no production role enforcement or backend. The workspace has no Git metadata for a commit, PR or CI handoff.

## Catalog ownership, store pages and appearance · 2026-12-19

| Check | Result |
| --- | --- |
| `npm run test:architecture` | Exit 0. Both ARCH-WEB tests passed. Valid and prohibited imports, cycle fixtures and the production dependency graph cover all three React apps, shared management and core. |
| `npm test` | Exit 0. 46 tests passed in eight files with zero skips, including both architecture tests. |
| `npm run build` | Exit 0. TypeScript and Vite passed. The same two Lucide module directive warnings remain. |
| Local HTTP and static checks | Node fetch returned 200 for all three entry points, Arabic preview URL, theme tokens and the page, appearance and storefront modules. All CSS variables resolved in the seven stylesheets. No physical directional spacing or alignment declarations or common credential markers matched the scans. |

New tests exercise owner filters and publishing, option previews and draft preservation in both workspaces, bilingual content validation and publishing, conflicting changes, plain text rendering, old storage migration, theme persistence, localization and badge direction in the catalog and gallery. The palette test checks a minimum contrast of 4.5 to 1 for 16 key token pairs under both modes in all three accent presets. This does not measure text over photographs or the final rendered layout.

Independent source review identified a language mismatch in the admin page link and nowrap styling for editable names and options in order lines. The link now carries the selected locale without overwriting the viewer's saved preference. Order and cart text can wrap. The full suite passed after both changes.

Browser and Playwright runs were excluded by instruction. Desktop and mobile visual appearance remains unverified. No Git metadata, remote, scoped governance documents or approved release baseline are present in this prototype workspace. No commit, PR, CI, deployment or production policy approval is claimed.

## Product management, order grid and sales reports · 2026-12-19

Scope covers the requested customer, admin and supplier frontend changes in the local React demo. No backend or payment operations were added.

| Check | Result |
| --- | --- |
| `npm run test:architecture` | Exit 0. Both ARCH-WEB checks passed across all three web apps, shared management and core. Includes valid imports, prohibited imports and cycle fixtures. |
| `npm test` | Exit 0. All 36 tests passed across five files with no skipped cases, including the architecture checks. |
| `npm run build` | Exit 0. TypeScript and Vite passed, with the existing two Lucide client directive warnings. |
| Local HTTP checks | HTTP 200 for the three app entry points, accounting module and product editor module. |
| Source checks | No physical directional spacing or alignment declarations matched the CSS scan. No common credential markers matched the source scan. |

The 12 management tests cover options through submission, review and purchase, custom values and validation, stale cart recovery, conflicting sample specifications, image handling and storage failure, supplier attribution for mixed orders, order stage changes, date filters and switching between Arabic and English. The independent code review flagged mismatched cart quantities and sample colors after option edits. Both fixes have regression tests.

Image decoding and canvas were mocked for jsdom upload tests. Browser runs were excluded by instruction. Responsive rendering, native file decoding, pointer drag gestures and animation appearance remain visually unverified. This directory has no Git metadata, so no commit, PR or CI run is associated with the update.

## Product details update · 2026-12-19

Local rerun on Windows x64 with Node 24.12.0. All commands exited successfully.

| Check | Result |
| --- | --- |
| `npm run test:architecture` | 2 ARCH-WEB checks passed for all three entry points and shared layers, including positive and negative fixtures. |
| `npm test` | 24 tests passed across 4 files with no skipped tests. Includes the architecture tests and six product detail tests. |
| `npm run build` | TypeScript and Vite passed. Lucide emitted the two client directive warnings described below. |
| Node fetch | HTTP 200 with the expected content types for the storefront, product page module and two new gallery images. |

Regression coverage includes direct links, focus, gallery controls, search history, private listings, legacy cart lines, distinct variants through checkout, Arabic labels, limits shared across configurations and rejection of invalid options. Initial runs exposed a null search history read and ambiguous button queries. The final run includes the fixes. Read-only review prompted focus and search fixes and more conservative descriptions for custom listings. The source scan found no credential markers. Browser checks were excluded by instruction. No Git metadata, CI or deployment was available for this update.

## Initial prototype

Local verification on 2026-12-19 used Node 24.12.0, npm 11.8.0 and Windows x64. Scope covers the requested frontend demo and synthetic data for the customer, super admin and supplier. This workspace contained no Git repository, existing app sources or project documentation tree. There is no commit, PR or CI result.

| Check | Result | Coverage |
| --- | --- | --- |
| `npm run test:architecture` | Passed, 2 tests, exit 0 | ARCH-WEB import checks across the three React roots, management features and shared core. Positive inward dependencies and negative reverse, cross-app and cycle fixtures. |
| `npm test` | Passed, 18 tests, exit 0 | Includes the two architecture checks, nine domain tests and seven React Testing Library tests in jsdom. No skipped tests. |
| `npm run build` | Passed, exit 0 | Strict TypeScript and Vite multi-page build for all three entry points. Two Lucide module directive warnings in the client bundle. |
| Local HTTP checks with Node fetch | Passed | HTTP 200 for all three Vite pages and corresponding React entry modules. |
| Source scan | No matches | Checked app, shared and test sources for common credential markers. |

Domain checks cover price parsing, review and rejection, resubmission, automatic publishing, submission pause, ownership, stale commands, order totals, stock limits and fulfillment. UI checks cover language direction, shopping and saving, product form validation, approval and search, settings, unavailable cart lines, reduced stock and checkout through shipping.

The first component run exposed a missing space in a product button's accessible name. The button now includes an explicit name and the test targets the active dialog. Read-only review also identified unapproved product details in cart rows and an unusable quantity stepper after a stock reduction. Both have regression coverage in the final run.

No browser runs were performed under the user instructions. Responsive appearance and native dialog behavior remain visually unverified. Live authorization, payments, supplier services, concurrent writes across devices, backend integration and deployment are outside this prototype.

## Order lifecycle and the facts a buyer needs · 2026-12-21

Branch `feat/order-lifecycle-and-policy-display`, rebased onto main `c6f8c55` (design system) after
main `17d1c9a`. Three commits: the batch itself, the days left in the return window, and the time
left in the cancel window.

- `npm run typecheck` (every workspace and the root) exited 0 on the rebased head.
- `npm test` on the rebased head, run in three shards because one run exceeds the command limit:
  119 + 142 + 75 = 336 tests in 49 files, no failures.
- On the rebased head `c6f8c55` + this branch: `npm run boundaries` ("Workspace boundaries OK: 3
  apps, 2 packages"), `npm run build` (all three apps built), `npm run bundle-check` ("Bundle
  isolation OK"), `npm run app-paths` ("App paths OK: / -> customer-web, /admin/ -> admin-web,
  /supplier/ -> supplier-web") and `npm run dev:dependency-scan` (all three apps passed).
- New tests. `tests/order-lifecycle.test.ts` (15) drives the commands: cancel inside and outside the
  window, cancel after shipping, a second cancel, the stock coming back, the sales report dropping a
  cancelled order, a cancelled order refusing to advance, a return request recorded with its case, a
  return refused before delivery / outside the window / over the quantity / without a reason, a live
  return counting against what is left, a return refused on a cancelled order, staff accepting a
  customer's request, a complaint case, and the helpers the screens read (window end, refusal,
  delivery day from prep days, case numbering).
  `tests/order-screens.test.tsx` (6) renders the customer order page and the admin board: the cancel
  action and the minutes it has left, the closed-window explanation, the return window with the days
  left and the supplier's policy, a return request showing its case and status, a complaint case,
  staff accepting a return from the board, and the Arabic page.
  `tests/offer-comparison.test.tsx` (2) renders the product page: two suppliers compared with their
  own price, processing time and return window, the chosen offer on the cart line, and no comparison
  when a product has one listing. `tests/order-labels.test.ts` now also guards the `Cancelled` label
  and the four return statuses.
- Captures were attempted and are not part of this evidence. The headless browser path migrates the
  stored snapshot on load and the demo installer then replaces it, so every order-page capture showed
  the same "Order unavailable" screen; the files were deleted rather than reported. The screens are
  proven by the tests above, not by a screenshot.
- Placing a demo order from a scripted browser needs one extra click that a person also needs:
  after the first paint the demo store finishes reading its snapshot, which moves the cart
  signature once, so CheckoutView shows "Your cart changed" with "Accept updated cart" and keeps
  the submit disabled until it is accepted. That is the guard working, not a dead checkout; with
  the accept clicked, the order places.

## Design system pass (2026-12-21)

- One control language: `packages/core/src/theme/primitives.css` owns every button, field,
  select, menu, chip, facet and card size, and `.primary`/`.secondary`/`.danger`/`.icon`/`.card`
  are aliases of it, so a screen cannot invent a size of its own.
- `tests/design-system.test.tsx` (11) covers the primitives where a person uses them: button
  sizes and variants, a loading button that will not fire twice, the three card sizes, and the
  dropdown's keyboard contract (open, walk, choose, Escape without choosing, focus back on the
  trigger, type-ahead, disabled).
- `tests/design-consistency.test.ts` (3) is the guard: no stylesheet outside `primitives.css`
  may give `.primary`/`.secondary`/`.danger`/`.btn` a height or a padding, and the catalogue's
  sort and filters may not go back to a native `<select>`. It proves it fails on the shapes it
  forbids.
- The catalogue's sort and filters are one row: the count and the sort share the head row with
  the Filters button, the applied filters appear as removable chips, and the panel behind the
  toggle carries the facets with a count per option from the new repository `facets()`.
- Captures: 99 shots across the three apps, every route at 360, 390, 768 and 1440 in Arabic and
  English plus dark, each taken only after its own settle condition held. They are listed with
  their sha256 in the handover rather than committed here.
- Limit, stated plainly: the error state is covered by tests (`tests/ui-states.test.tsx`,
  `tests/design-system.test.tsx`) and NOT by a capture. Corrupting the stored snapshot does not
  reach it, because the store falls back to the seed by design, and failing a repository read on
  purpose would need a temporary hook in shipping code.

## Supplier store-pages removal and the create-package flow (2026-12-21)

- `npm run typecheck` exited 0 for the three workspaces and the root project.
- `npm run boundaries` OK (3 apps, 2 packages). `npm run build` OK for the three apps.
  `npm run bundle-check` OK: each app ships only its own screens. `npm run app-paths` OK: `/`,
  `/admin/` and `/supplier/` each serve their own app and load their own assets.
  `npm run dev:dependency-scan` OK for the three apps.
- `npm test` exited 0: 55 files, 376 tests, none skipped.
- `tests/packages-screen.test.tsx` (5) covers the two surfaces this branch changes: the supplier
  has no Store pages tab and its other tabs are untouched, the old `#/store-pages` path falls to
  the supplier overview, the admin keeps its store pages editor, no source file still names
  `SupplierStorePagesView` or `routeNames.supplier.storePages`, a package created from the admin's
  packages screen is listed there at once with its own pack size and price, a supplier's package
  lands Pending in the admin's review queue, the paused setting disables the new button, and the
  bundle keeps its own editor and action.
- The two store-page proposal tests that used to drive the removed supplier screen now send the
  same page action directly and keep every assertion: the change stays private until the admin
  approves it, the published language is isolated, and a rejection reaches the supplier on its
  Reviews screen where it can be dismissed.
- Captures: the supplier overview at 1440 in Arabic with no Store pages tab, and Packages & offers
  in Arabic at 1440 and 360 with the new action beside "New bundle". The new-package dialog itself
  is proven by the tests above, not by a capture.

## Arabic vocabulary: one word per concept (2026-12-21)

- Copy only: 37 Arabic strings changed across `ar.base.json` (2), `ar.customer.json` (5) and
  `ar.management.json` (30). No English key, English value or code identifier changed.
  pack = عبوة / عبوات, kit = طقم / أطقم, bundle = باقة / باقات, offer = عرض / عروض.
- `tests/arabic-vocabulary.test.ts` (4) is the guard. It fails when a word is claimed by two of the
  four concepts, when a bundle's copy uses another concept's word for a key whose English names
  one of them, when such a key names none of its own concept, and when the retired word حقيب
  appears anywhere. It proves itself on a fixture of the four forbidden shapes and on the fixed
  copy, and it asserts it reads the three bundles the apps register.
- The guard found one string the manual pass missed: "Use 2 to 9999 units and a positive pack
  price…" said only سعرًا موجبًا in Arabic, with no pack in it. It now says سعر عبوة.
- `npm run typecheck` 0, `npm run boundaries` OK, `npm run build` OK, `npm test` exited 0 with
  56 files and 380 tests, none skipped.
- Captures: the supplier's Packages & offers in Arabic at 1440 (العبوات والعروض, عبوة جديدة,
  باقة جديدة, الباقات) and the storefront's kits page in Arabic at 1440 (الأطقم).
