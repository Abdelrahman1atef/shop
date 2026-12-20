# Dental Shop — Project Agent Instructions

## This repository

This tree is the React frontend prototype only: three Vite apps under `apps/` and the two workspace
packages `packages/core` and `packages/shared`, running on synthetic data in the browser. There is
no backend, database, Flutter client or deployment in it, so the Laravel, MySQL and Flutter
sections below describe the wider project rather than this tree. Most of the documents this file
links to are not part of this repository either: [docs/README.md](docs/README.md) now exists and
indexes what does.

Start with [README.md](README.md) and [docs/README.md](docs/README.md). The product decisions, the
data model, the UI states and the route map are in `docs/design/`.

## 1. Project Scope

Dental e-commerce pilot. The marketplace model is multi-supplier; see
[docs/design/data-model.md](docs/design/data-model.md).

Applications:
- Customer Web: React, `apps/customer-web`
- Super Admin: React, `apps/admin-web`
- Supplier Portal: React, `apps/supplier-web`
- Customer Mobile: Flutter
- Backend: Laravel
- Database: MySQL

No marketplace or supplier dashboard in the pilot. Superseded for this repository: the supplier
portal in `apps/supplier-web` is part of the product, and the marketplace preview was removed. See
[docs/design/routes.md](docs/design/routes.md).

## 2. Source of Truth

Read the latest approved owner decisions,
Governance v39 and applicable feature specifications.

Use the effective approved technical baseline.

Proposals and historical references are not approvals.

## 3. Mandatory Engineering Rules

Read the relevant rules under .agents/rules/.

Respect the approved architecture.
Inspect existing code before making changes.
Reuse or extend before creating new abstractions.

Do not change Flutter architecture.

## 4. Development Process

Discover
Analyze
Plan
Implement
Test
Review
Document

Use the relevant skill and workflow.

## 5. Business and Security Constraints

Never invent business rules.
Never bypass authorization, inventory controls,
financial approvals or audit requirements.

Do not implement unresolved gated behavior
as a production capability.

## 6. API and Database

Use approved API operations and schemas.
Follow the effective database design.
Preserve money precision and historical records.
Handle concurrency and idempotency safely.

## 7. Testing

Run relevant tests.
Report actual results.
Never mark an unexecuted test as passed.

## 8. Change Control

Business or architecture changes require approval.
Record technical deltas and affected requirements.

## 9. Definition of Done

Apply the project Definition of Done.
Disclose all remaining blockers and limitations.

## Mandatory first-pass quality gate

Before using `READY_FOR_REVIEW`, apply the complete acceptance and delivery gate in [.agents/rules/global/01-agent-workflow.md](.agents/rules/global/01-agent-workflow.md#mandatory-first-pass-quality-and-delivery-gate). It is bounded by the explicit task authority and complements, rather than replaces, the Definition of Done.
## Mandatory reading and discovery

Start with [docs/README.md](docs/README.md) and the owner decisions. The F01–F14 sources, S01–S05 and the S01 v1.2 correction chain are not part of this repository; where they are absent, the documents under [docs/](docs/README.md) are what this tree is held to. Read the closest scoped AGENTS.md and applicable global and application rules. Explicitly read .agents/skills/<name>/SKILL.md and .agents/workflows/<name>.md when native discovery is unavailable.

In this repository, use the simple monorepo with independent React applications on synthetic data; the Laravel monolith and the single MySQL database describe the wider project, not this tree. Use Arabic for all progress updates, questions, and owner-facing communication. Use English for technical engineering instructions. Validate through automated checks. Preserve Flutter source, dependencies, rules and configuration.

## Task review and Git handoff

Apply the [global task workflow](.agents/rules/global/01-agent-workflow.md). The delivery handoff for the project owner is Arabic. Use English for code, identifiers, comments and technical instructions. Before each task, fetch and compare main, inspect open pull requests and branches, and confirm no concurrent work owns the same phase.

Use one branch per phase, branched off main. Land work in this order:

1. Push the branch and open a pull request against main. Never push directly to main.
2. Wait for CI to be green. A red check, or one that did not run, is not a review.
3. The pull request is independently reviewed before it merges. The review reads the diff and reports what it found; findings are fixed on the same branch, and the branch goes green again.
4. Merge with a merge commit, never a squash, so the branch's commits stay in the history. Prefer the API merge endpoint, which records the pull request as merged; a local `--no-ff` merge followed by a push leaves the pull request reading as closed even though the work landed.
5. Delete the branch after the merge.

This is the workflow in force. An earlier version of this file said to never merge into main. That is no longer the rule: reviewed, green work is merged by whoever owns the repository, with a merge commit, and the branch is deleted afterwards. What has not changed is the bar: a pull request merges only when CI is green and it has been reviewed, and nobody force-pushes over someone else's work. A force-push is only ever acceptable on a branch nobody else has based work on, and even then ask first.

Affected-area automatic CI remains authorized. Run the applicable local checks before pushing, and report the exact commit and the exact result of each check; never mark an unexecuted check as passed. The project status, task register and review findings registers are not part of this repository; [docs/development/TEST_EVIDENCE.md](docs/development/TEST_EVIDENCE.md) is the record of what each change was verified with, and [README.md](README.md) lists the checks available here.

## Flutter instruction scope

For `customer-mobile/`, read the existing [Flutter rules](customer-mobile/.agents/rules/00_global_rules.md), relevant Flutter skills and workflows, then apply the global project rules and shared API contracts. Use Flutter-specific instructions for implementation decisions inside Flutter. The Laravel and React rule sets apply within their own applications. Read the Flutter catalog explicitly when the coding client does not auto-discover nested agent files.

## UI design reference (DR-UI-FOUNDATION-001)

For assigned React or Flutter UI work, read the [current design entry point](docs/design/README.md) and [owner decision](docs/governance/approvals/OWNER_DECISIONS_2026-12-07_UI_FOUNDATION.md). The existing Figma, UI-01 and B0 are flexible visual preferences, not implementation contracts. Do not wait for Figma access, B0 authoring, fixed screen counts or pixel approval. Reuse existing components and adapt presentation within approved scope, maintaining accessibility, AR/EN and RTL/LTR, real API states, security and architecture. Never copy obsolete business behavior from mockups. Record material deviations; request owner approval only for changes requiring existing change control. This does not authorize an unassigned implementation task. DR-F02-DRAFT-004 separately accepts finite Stage B synthetic progression; DR-UI-FOUNDATION-002 separately authorizes [UI-FOUNDATION-01](docs/development/UI_FOUNDATION_01_IMPLEMENTATION_PROMPT.md) for existing client UI only. Future business features still require authorization.

For each assigned UI feature, read the [owner-supplied Figma CSS export review](docs/design/figma-export-2026-12-08/README.md), [design system details](docs/design/figma-export-2026-12-08/DESIGN_SYSTEM_DETAILS.md) and [screen index](docs/design/figma-export-2026-12-08/SCREEN_INDEX.md). Inspect relevant raw line ranges before adapting the actual UI. Do not copy raw CSS, mockup secrets/data or obsolete flows. No Figma access or additional feature authority is implied.

## Mandatory architecture regression gate (owner instruction — 2026-12-09)

Read [architecture regression rules](.agents/rules/global/10-architecture-regression.md) before changing code, dependencies, contracts, tests or architecture rules. Execute the affected architecture suite in addition to applicable unit, integration, contract, security and regression checks. Rule conformance must be demonstrated by executable checks where practical, not by documentation alone. Preserve the approved architecture and Flutter-specific conventions. The ARCH-BASELINE-01 executable baseline has local evidence recorded in `docs/development/TEST_EVIDENCE.md`; report local check statuses precisely. Independent acceptance is pending, so do not report overall architecture acceptance until that review. This rule does not authorize a feature, architecture change, CI or deployment.

## Verification standard and active architecture baseline

Read [Testing and Architecture Verification Standard](docs/development/TESTING_AND_ARCHITECTURE_STANDARD.md) for all engineering changes. Use [ARCH-BASELINE-01 implementation brief](docs/development/ARCH_BASELINE_01_IMPLEMENTATION.md) for the owner-authorized initial baseline. The [source inventory](docs/development/TEST_VERIFICATION_SOURCE_INVENTORY.md) is discovery evidence, not a test pass. Checker/workflow self-tests and golden contract fixtures complement existing suites. Run CI on every push and keep the existing approved architecture.

## Frontend UI guardrails

This repository contains three React 19 + Vite applications under `apps/` — `customer-web`, `admin-web` and
`supplier-web` — plus two workspace packages, `packages/core` and `packages/shared`. They use the existing CSS
variable/token theme, shared local primitives, Cairo typography, and RTL/LTR localization.

- Reuse existing design tokens, CSS variables, shared primitives, and application patterns before adding new styles or abstractions.
- Use logical CSS properties and utilities for direction-sensitive layout (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start`, and `end`); do not introduce physical `left`/`right` margins, padding, or alignment rules.
- Preserve Cairo’s configured weights and line-heights, and verify Arabic diacritics and numeral rendering whenever text styles change.
- Maintain a clear typographic hierarchy, consistent spacing, accessible contrast, visible keyboard/focus states, and equivalent AR/EN behavior.
- Avoid generic AI-template layouts, redundant wrapper elements, one-off visual systems, and unrequested UI libraries.
- Keep UI changes inside the owning React application and preserve API, authorization, business-logic, and architectural boundaries.
- The three apps are separate applications, not one app with three routers. A customer bundle must never carry admin or
  supplier code. `npm run boundaries`, `npm run bundle-check` and `tests/architecture.test.ts` enforce this; do not weaken
  them to make a change fit.
- One origin, three paths: `/` is the storefront, `/admin/` and `/supplier/` are the staff apps (`base` in each
  `vite.config.ts`). `npm run dev` and `npm run preview` serve all three from `http://localhost:5170`.
- For both `admin-web` and `customer-web`, require Playwright checks at desktop and mobile viewports in both LTR and RTL; when Playwright/browser inspection is unavailable or not authorized, run the strongest applicable automated checks and report the limitation.

## Monorepo layout and checks (React applications)

```
apps/customer-web   apps/admin-web   apps/supplier-web   each: package.json, vite.config.ts, index.html, src/
packages/core       http, result, query, router, theme, ui, utils, i18n, config, validation
packages/shared     domain, data, state, di, presentation, features/ (the features two or more apps use)
```

Features are vertical slices: `data` (data source, model, repository), `state`, `di`, `router`,
`presentation` (views, sections, widgets). A feature used by one app lives in that app under
`src/features`; the moment a second app needs it, it moves to `packages/shared/src/features`.
No feature imports another feature. `core` knows no feature. A View is layout, a Section talks
to the store, a Widget is presentation only.

Run `npm run verify` before calling any React change done: typecheck for every workspace and the
tests, workspace boundaries, the full test suite, all three builds, bundle isolation, and the
path check that `/`, `/admin/` and `/supplier/` each serve their own app. Report the exact result;
never mark an unexecuted check as passed.
