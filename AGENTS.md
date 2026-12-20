# Kelancare — engineering notes

Three React apps in one npm workspaces monorepo. Read `README.md` first for the layout and
the commands.

## Ground rules

- Work inside one workspace. An app never imports another app; a package never imports an
  app. `npm run boundaries` fails the build if that happens.
- A feature belongs to the app that uses it. The moment a second app needs it, it moves to
  `packages/shared/src/features/<name>` with the same internal layout.
- Keep the per-feature structure: `data` (data source, model, repository), `state`, `di`,
  `router`, `presentation` (views, sections, widgets).
- Presentation never touches a data source or repository. Sections talk to the state layer,
  views lay out, widgets stay presentational.
- Every repository answers with a `Result`; nothing throws across a layer boundary.
- No direct network calls outside `packages/core/src/http`.
- Never invent business rules. The sample store, its commands and its validation in
  `packages/shared` are the whole behaviour; change them deliberately or not at all.

## Before calling a change done

```bash
npm run verify
```

That runs typecheck for every workspace and the tests, the workspace boundary check, the full
test suite, all three builds and the bundle isolation check. Report the exact result; never
mark an unexecuted check as passed.

## Notes

- `tests/` is an acceptance suite at the repo root. It imports all three apps on purpose and
  is exempt from the boundary script because nothing ships it.
- There is no ESLint configuration in this repo yet. The boundary and architecture checks are
  the enforced rules; a lint layer is a separate piece of work.
- `packages/core/src/i18n` holds the shared Arabic copy; each app registers its own bundle
  (`ar.customer.json`, `ar.management.json`) so no app ships another app's strings.
- The marketplace preview is a self-contained prototype: it owns its hash routes, its store
  and its storage key, and stays outside the app router.
