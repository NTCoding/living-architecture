# Software Factory v1 Agent Playbook

This directory (`/tools/software-factory-v1`) contains Living Architecture's standalone Software Factory tool. It participates in the outer pnpm/Nx workspace so root `pnpm build`, `pnpm test`, `pnpm lint`, and `pnpm verify` include it automatically, while remaining completely code-decoupled so it can be moved into its own Git repository later.

## 1. Architectural boundaries (non-negotiable)

- **Everything factory-related lives inside `/tools/software-factory-v1`**: packages, apps, `.riviere/` role-enforcement configs, ADRs, plan docs, and Git-versioned planning artefacts (`artifacts/planning/PRDs/<slug>/`).
- **Package scope**: all internal packages use `@software-factory/*`. Never import `@living-architecture/*` inside `@software-factory/*` runtime code (the sole pragmatic exception is `scripts/run-role-check.ts`, which invokes the workspace's Rivière role-enforcement runner until published on npm).
- **Five domain-driven subdomains**, each owning its own `published-language` (never create generic `contracts`, `overview`, `shared`, `common`, `utils`, or `helpers` packages):
  - `packages/planning/{published-language,domain-model,use-cases}`
  - `packages/issue-tracking/{published-language,domain-model,use-cases}`
  - `packages/execution-telemetry/{published-language,domain-model,use-cases}`
  - `packages/kanban-boards/{published-language,domain-model,use-cases}`
  - `packages/inbox/{published-language,domain-model,use-cases}`
- **Three dedicated apps** with strict protocol separation:
  - `apps/web` — Living CAD web UI (`React 19 + Vite + Tailwind CSS v4`)
  - `apps/bff` — Node 24 + Hono HTTP/SSE Backend-For-Frontend + localhost static web host (`127.0.0.1`)
  - `apps/cli` — Standalone `factory-plan` CLI for AI agents and operators
- **Zero cross-coupling between `kanban-boards` and `inbox`**: both read via injected ports and subdomain `published-language` contracts.
- **Browser-safe domain models**: every `published-language` and `domain-model` package must remain 100% browser-safe (zero `node:fs`, `node:sqlite`, or `node:child_process` imports).

## 2. Rivière role enforcement and code quality

- Every exported declaration in `packages/*/*`, `apps/bff`, `apps/cli`, and `apps/web` must carry an honest `/** @riviere-role <role-name> */` annotation matching `tools/software-factory-v1/.riviere/role-enforcement.config.ts` and `docs/architecture/ADR-001-folder-structure-and-roles.md`.
- Follow Living Architecture's code quality standards:
  - No `any`, no `as` assertions (`as const` only), no `!` non-null assertions, no `let`, no inline comments, no generic names (`data`, `utils`, `helpers`, `common`, `shared`, `manager`, `handler`, `processor`).
  - Zod schemas at every external boundary; discriminated unions with exhaustive matching; fail-fast custom error classes.
  - 100% test coverage enforced on every `published-language`, `domain-model`, and `use-cases` package.
  - Never suppress lint, coverage, or role-enforcement rules; fix the design instead.

## 3. Living CAD Design System rules (`apps/web`)

Read `apps/web/src/design-system/DESIGN-SYSTEM.md` (created in Task 2.1) before adding or modifying any UI feature.

- **Visual identity**: Living CAD — Navy Command Frame (`#091526`) + X-Axis Coordinate Ruler over luminous daylight drafting canvas (`#F3F7FC`, `21px` minor / `84px` major grid) with frosted glass surfaces (`backdrop-filter: blur(20px)`).
- **Motion means a job is running**: nothing on the page moves for decoration. The only motion is the `WorkingIndicator` primitive: its `@keyframes` live in `apps/web/src/design-system/tokens/tokens.css` and its eight variants live beside it in `apps/web/src/design-system/primitives/working-indicator*.tsx`. Never add `@keyframes`, animation classes, or moving dashes anywhere else in `apps/web`.
- **Uniform `5px` technical corners** (`--radius-technical`) everywhere. No rounded-full pills, no left-edge accent stripes on cards or menus, no pastel background fills behind text labels.
- **Anti-drift enforcement**: never write raw hex/rgb literals, `@keyframes`, or arbitrary border-radius overrides inside `apps/web/src/features/**`. Always import closed-variant primitives from `apps/web/src/design-system/` (`CommandBar`, `CoordinateRuler`, `LayerRail`, `GlassPanel`, `CadCard`, `FlowNodeStrip`, `SegmentedControl`, `Button`, `StatusSignal`, `DataTable`, `Modal`, `EmptyState`, `ErrorNotice`, `WorkingIndicator`).
- **Feature isolation**: features under `apps/web/src/features/` must never import each other and must never call `fetch`, `localStorage`, or Node APIs directly — all I/O flows through `apps/web/src/runtime/` (`FactoryClient`).
- **Desktop wide (`1440×900`) and laptop (`1280×800`) viewports only**.

## 4. Future architecture watch item — Effect UI

Per architectural decision `d-8`, V1 builds `apps/web` with **React 19 + Vite + Tailwind CSS v4** for maximum velocity and zero pre-release packaging churn.

> **Review note for future iterations**: Re-evaluate [Effect UI](https://ui.effect.website/) (`@effect/ui` + `@effect/ui-kit`) once it is publicly published as a stable release on npm. Its Elm Architecture per component, Effect `Layer` dependency injection, and built-in AI-agent DevTools / message-rewind inspection are a strong strategic fit for the Software Factory's long-term AI-native frontend architecture.

## 5. Verification loop

Before committing any change in `/tools/software-factory-v1`:

1. Run `pnpm verify` from the repository root (includes `software-factory-role-check`, `lint`, `typecheck`, `test`, `build`, `lint-md`, and `knip`).
2. Run Playwright E2E and visual regression tests for UI or full-stack changes.
3. Run `pnpm factory:sandbox:teardown` to confirm zero `.test-sandbox/` files leaked into `git status`.
