# UI states, spacing and layout

Every screen has four things to show: it is loading, it failed, it has nothing to show, or it has
content. Before this pass each screen wrote those four by hand, so there were six hand-written
loading treatments, empty messages written per screen, and screens that showed "no products" while
they were still loading. This document is what stops the next feature inventing its own.

Two rules come out of it, and both are structural rather than a matter of taste:

1. **A view never writes `status === "success" ? x : []`.** An empty array standing in for a
   screen that has not loaded yet is a lie the UI tells before it has looked, and it makes a
   failure read as "nothing here". Empty is reachable only from success.
2. **A screen's copy is translated where it is written, and failure copy comes from the failure
   code, not from an English message produced below.** No layer's `message` string reaches the
   Arabic UI.

## The primitives

| Primitive | File | What it is for |
| --- | --- | --- |
| `StatePanel` | `packages/core/src/ui/StatePanel.tsx` | One block for the loading, empty or error case of any screen, in any app. |
| `Announcement` | `packages/core/src/ui/Announcement.tsx` | The live region that loading, empty and skeleton labels are announced through. |
| `Skeleton`, `SkeletonText`, `SkeletonCards`, `SkeletonRows`, `SkeletonGroup` | `packages/core/src/ui/Skeleton.tsx` | Placeholders that hold a screen's layout while it loads, so the page does not jump when data lands. |
| `ScreenState` | `packages/shared/src/presentation/widgets/ScreenState.tsx` | Renders a feature's `loading \| success \| error` union, and nothing else. |
| `AppErrorBoundary` | `packages/core/src/ui/AppErrorBoundary.tsx` | Last line of defence: an unhandled render error shows a panel instead of a white page. |
| `RouteErrorView` | `packages/shared/src/presentation/widgets/RouteErrorView.tsx` | The router's `errorElement`: a screen that throws is replaced inside the layout. |
| `ShopGate` | `packages/shared/src/presentation/widgets/ShopGate.tsx` | Renders the shop session's own loading and error case once, at the root of each app. |

All of them are exported from `@shop/core/ui` or from the shared presentation folder; nothing here
is copied into an app.

### StatePanel

```tsx
<StatePanel
  tone="empty"                      // loading | empty | error
  title={t("No products found.")}
  detail={t("Try a different search.")}
  action={{ label: t("Clear"), onClick: clear }}
/>
```

It carries no strings of its own: the copy is passed in already translated, so a screen cannot
ship an untranslated state by accident. `compact` is the same block at row size, for a panel
inside a card. `children` renders under the detail when a state needs an extra control.

Announcement is the part that is easy to get wrong. An error is announced on insertion, which is
what `role="alert"` does. Loading and empty cannot be announced that way: a live region created
with its text already inside it is not read out. So the visible block stays quiet, and
`Announcement` mounts a `role="status"` region empty and fills it one tick later, which is the
change assistive technology announces. The skeletons announce through the same component.

### Skeletons

`SkeletonGroup` takes a label and announces it through `Announcement`, the same region the state
panel uses, rather than an `aria-label`, because a live region announces its text and not its
accessible name. The blocks themselves are `aria-hidden`, so the label is all that is read. The
group is not marked `aria-busy`: busy defers the announcement until it clears, and this region
unmounts instead of clearing.

`SkeletonCards` uses the real `.grid-cards` and takes the real card height, so the grid does not
reflow when content arrives. `SkeletonRows` does the same for the record tables in the admin and
supplier apps.

### ScreenState

`ScreenState` is the one place a feature's state union is turned into pixels:

```tsx
<ScreenState
  screen={screen}                       // { status: "loading" | "success" | "error", failure? }
  loading={<SkeletonCards count={8} />}
  // Only when the data is actually empty. Passing it unconditionally shows the
  // empty panel on every success, whatever the data.
  empty={rows.length ? undefined : { title: t("No products yet.") }}
  errorTitle={t("We could not load the products.")}
  onRetry={reload}
  retryLabel={t("Reload")}
>
  {content}
</ScreenState>
```

`ScreenStatus` is exactly three statuses, and the feature unions in each `*_states.ts` stay at
those three. A screen is empty when its **data** is empty, which is a fact about the data and not
a fourth state: modelling it as a status lets a screen claim "nothing here" before it has looked.
If a feature union ever grows a status, `ScreenStatus` grows with it, and the assignability check
in `tests/ui-states.test.tsx` fails until it does.

`empty` is a value, not a switch: once `screen.status === "success"`, `ScreenState` renders the
empty panel whenever `empty` is passed, whatever the data holds. So pass it conditionally, derived
from the data (`rows.length ? undefined : {...}`), and never alongside content that is meant to
render. Leaving it out means the screen cannot be empty, which is the right answer for a screen
whose content is meaningful when empty.

Failure copy comes from `failureMessageKey(screen.failure)` in
`packages/core/src/result/failure.ts`: the failure's `code` maps to an i18n key, and the English
`message` the layer below wrote stays on `failure.cause` for diagnosis. A test checks that every
code maps to a key the base bundle holds.

### AppErrorBoundary, RouteErrorView and ShopGate

The three of them are mounted once per app, in `apps/<app>/src/App.tsx`:

```
AppErrorBoundary            (outside the providers, so a failing provider is caught too)
  └── <app>Providers
        └── ShopGate        (the shop session's loading and error case)
              └── RouterProvider
```

- `AppErrorBoundary` takes the app's name (so the log says where it fired), the panel copy, and a
  `resetKey`. It logs `[<app>] unhandled UI error at <route>` with the component stack, and clears
  the caught error when `resetKey` changes, which is how a navigation gets the app back.
- `RouteErrorView` is attached as `errorElement` on a pathless group inside each app's layout, so
  a screen that throws is replaced in place and the header, the navigation and the browser history
  stay usable. It reads the error through `toFailure` and offers "Back to the start".
- `ShopGate` renders the session's loading and error case before any screen can call `useShop()`.
  The session reports `loading` until the stored snapshot is in memory, which with IndexedDB is the
  first paint of every app, so the loading branch is what a person sees on a cold start and the
  sample store never flashes before the real snapshot arrives. `useShop()` keeps its throw as an
  invariant, and its message says so: a consumer rendered outside the gate is a bug, not a state a
  person can reach.

## Spacing

`packages/core/src/theme/tokens.css` carries one scale for all three apps:

| Token | Value |
| --- | --- |
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 24px |
| `--space-6` | 32px |
| `--space-7` | 48px |

`--space-sm`, `--space` and `--space-lg` stay as aliases of `--space-2`, `--space-4` and
`--space-5`, so the screens written before the scale keep working and cannot drift away from it.
New code uses `--space-N`.

The layout tokens sit next to them: `--gutter: clamp(16px, 4vw, 40px)`, `--content: 1280px`,
`--content-narrow: 880px`, `--card-pad: var(--space-5)`, `--section-gap: var(--space-7)`,
`--grid-gap: var(--space-4)`.

## Layout classes

`packages/core/src/theme/layout.css` is imported by `base.css`, so every app has these:

| Class | What it does |
| --- | --- |
| `.page` | The content column: centred, capped at `--content` plus two gutters, with the gutter as inline padding. |
| `.page-narrow` | The same column at `--content-narrow`, for forms, store pages and anything that reads as a document. |
| `.section` | A vertical block; `.section + .section` takes `--section-gap`. |
| `.page-title` | The title row: heading on one side, actions on the other, wrapping on narrow screens. |
| `.card` | The card surface: surface colour, border, radius, `--card-pad`, and `overflow-wrap: anywhere` so a long SKU cannot push a card wide. |
| `.grid-cards` | The card grid: `repeat(auto-fill, minmax(min(100%, 260px), 1fr))` with `--grid-gap`. |

Every value carries its own `var()` fallback, so the file still lays out correctly when it is
loaded without `tokens.css`.

## Breakpoints

The shared shell in `packages/shared/src/presentation/styles/workspace.css` is built around four
widths, and they are the ones new work should use:

| Width | What changes |
| --- | --- |
| `max-width: 1150px` | The sidebar narrows and the record rows tighten. |
| `max-width: 980px` | The workspace stops being a grid and stacks. |
| `max-width: 760px` | The desk and the main panels go to one column. |
| `max-width: 440px` | Paired fields and tabs wrap. |

Everything else in the tree still carries its own width, because each screen was written before
there was a set: `600`, `620`, `680`, `730`, `780`, `800`, `880`, `1000`, `1100`, `1150`, `1250`,
plus a few very narrow ones at `355`, `380`, `420`, `520`, `560`. The shell itself carries two more
for single blocks, `660` and `480`. None of that is a second scale and it should not be read as
one. Moving a screen onto the four above is part of the spacing pass; a new screen should not add
another.

## Moving a screen onto this

1. Keep the feature's `loading | success | error` union as it is. Do not add an `empty` status.
2. Replace the hand-written branches with `ScreenState`, passing a skeleton that holds the real
   layout and an `empty` object whose copy you have translated.
3. Delete the `status === "success" ? x : []` fallbacks. If a value is needed outside the render,
   derive it inside the success branch, not as an empty default.
4. Move the screen's own margins and paddings onto `--space-N`, `.page` and `.section`.
5. If the screen can throw, nothing else is needed: the app's `errorElement` and
   `AppErrorBoundary` already cover it.

Views and hooks that still use the ternary fallbacks (`ProductListSection`, `CartView`,
`QuickCartPanel`, `OrdersView`, `CatalogView`, `StorePageView`, `ProductDetailsView`,
`state/use_product_details.ts` and `state/use_shop.ts`) are being converted as each is touched. Do
not copy their pattern into a new screen.
