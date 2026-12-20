# Kelancare marketplace preview (removed)

The simulated marketplace preview is gone. It was a frontend exploration approved on
19 December 2026 that mounted a connected prototype at `#/market` inside each of the three
apps. The owner asked for its routes and every link to them to be removed and for the apps to
serve their own routes only, so `#/market`, `#/market/item/...`, `#/market/cart`,
`#/market/again`, `#/market/suppliers/...`, the supplier desk routes and the admin desk routes
are no longer preview routes. No app renders a preview for them and no app links to one. An old
bookmark now lands on whatever that app shows for a path it does not know: the storefront's
not-found page, and the staff overview. No
redirect was added, because a redirect would be a `#/market` route.

## What was removed

- The preview route namespace and its matcher (`#/market` and everything under it) in all
  three apps, plus the wrapper that swapped the whole app for the preview when the hash
  matched.
- The preview strip that linked the storefront, supplier portal and super admin previews, and
  its reset dialog.
- The storefront header link and the staff sidebar link labelled "Marketplace preview".
- The preview screens, sections, widgets, styles, store, router helpers and dependency wiring
  that only existed to render those routes.
- `tests/market.test.tsx`, which drove those screens.

## What stays, and why

The preview data module stays under
`packages/shared/src/features/market-preview/data/`: the Zod snapshot schema, the sample data,
the snapshot parsing and local storage access, and the repository around it. The
`feature/unified-data-model` branch's migration tests import that module and call
`samplePreview()`, and the branch's mapping table is checked against its catalog and offer keys,
so the snapshot schema and those tests depend on it. The production migration path does not
import it. It is a data layer with no screen attached: nothing in the three apps renders it and
no route reaches it.

`tests/market-preview-data.test.ts` keeps the one test that only exercises that data module
(quoting per supplier, delivery grouped once per supplier, and the schema rejecting an
invalid configuration).

## Routes

The apps serve their own routes only. The full map, path by path, is in [routes.md](routes.md),
and `packages/core/src/router/route_names.ts` is the single list of paths. This document does not
repeat it, so the two cannot disagree.

## History

The sample snapshot, the isolation notes and the scenarios that the removed screens exercised
are recorded as historical evidence in [verification evidence](../development/TEST_EVIDENCE.md).
That record describes a preview that no longer exists; it is not a route map.
