# Software Factory v1 Agent Playbook

This directory (`/tools/software-factory-v1`) contains Living Architecture's standalone Software Factory tool. It participates in the outer pnpm/Nx workspace, which means that the root commands such as `pnpm verify` include it. Its code stays completely decoupled so that it can move into its own Git repository later.

## 1. Architectural boundaries (non-negotiable)

- **Everything factory-related lives inside `/tools/software-factory-v1`**. That includes the packages and the apps with their `.riviere/` role-enforcement configs. It also includes the documentation and the Git-versioned planning artefacts (`artifacts/planning/PRDs/<slug>/`).
- **Package scope**: all internal packages use `@software-factory/*`. Never import `@living-architecture/*` inside `@software-factory/*` runtime code (the sole pragmatic exception is `scripts/run-role-check.ts`, which invokes the workspace's Rivière role-enforcement runner until published on npm).
- **Five domain-driven subdomains**, each owning its own `published-language` (never create generic `contracts`, `overview`, `shared`, `common`, `utils`, or `helpers` packages):
  - `packages/planning/{published-language,domain-model,use-cases}`
  - `packages/issue-tracking/{published-language,domain-model,use-cases}`
  - `packages/execution-telemetry/{published-language,domain-model,use-cases}`
  - `packages/kanban-boards/{published-language,domain-model,use-cases}`
  - `packages/inbox/{published-language,domain-model,use-cases}`
- **Three dedicated apps** with strict protocol separation:
  - `apps/web`: Living CAD web UI (`React 19 + Vite + Tailwind CSS v4`)
  - `apps/bff`: Node 24 + Hono HTTP/SSE Backend-For-Frontend + localhost static web host (`127.0.0.1`)
  - `apps/cli`: Standalone `factory-plan` CLI for AI agents and operators
- **Zero cross-coupling between `kanban-boards` and `inbox`**: both read via injected ports and subdomain `published-language` contracts.
- **Browser-safe domain models**: every `published-language` and `domain-model` package must remain 100 per cent browser-safe (zero `node:fs`, `node:sqlite`, or `node:child_process` imports).

## 2. Rivière role enforcement and code quality

- Every exported declaration in `packages/*/*` and `apps/*` must carry an honest `/** @riviere-role <role-name> */` annotation matching `tools/software-factory-v1/.riviere/role-enforcement.config.ts` and `docs/architecture/ADR-001-folder-structure-and-roles.md`.
- Follow Living Architecture's code quality standards:
  - No `any`, no `as` assertions (`as const` only), no `!` non-null assertions, no `let`, no inline comments, no generic identifiers (`data`, `utils`, `helpers`, `common`, `shared`, `manager`, `handler`, `processor`).
  - Zod schemas at every external boundary; discriminated unions with exhaustive matching; fail-fast custom error classes.
  - 100 per cent test coverage is enforced on every package in `packages/`.
  - Never suppress lint, coverage, or role-enforcement rules; fix the design instead.

## 3. Living CAD Design System rules (`apps/web`)

Read `apps/web/src/design-system/DESIGN-SYSTEM.md` before adding or modifying any UI feature.

- **Visual identity**: Living CAD, a navy bar at the top (`#091526`) over a light canvas (`#F3F7FC`) with white surfaces. Nothing on a page is there for decoration.
- **Text**: use only the sizes of the type scale. Text is never smaller than `13px` and never written in capitals. Every word belongs on a surface.
- **Motion means a job is running**: nothing on the page moves for decoration. The `@keyframes` live in `apps/web/src/design-system/tokens/tokens.css`. Never add `@keyframes` or animation classes anywhere else in `apps/web`.
- **Uniform `5px` corners** (`--cad-radius`) everywhere. No left-edge accent stripes on cards or menus.
- **Anti-drift enforcement**: never write raw hex/rgb literals, `@keyframes`, or arbitrary border-radius overrides inside `apps/web/src/features/**`. Always import the primitives from `apps/web/src/design-system/`. `DESIGN-SYSTEM.md` lists them.
- **Feature isolation**: features under `apps/web/src/features/` must never import each other. They must never call `fetch`, `localStorage`, or Node APIs directly, because all I/O flows through `apps/web/src/runtime/` (`FactoryClient`).
- **Desktop wide (`1440×900`) and laptop (`1280×800`) viewports only**.

## 4. Future architecture watch item: Effect UI

Per architectural decision `d-8`, V1 builds `apps/web` with **React 19 + Vite + Tailwind CSS v4** for maximum velocity and zero pre-release packaging churn.

> **Review note for future iterations**: Re-evaluate [Effect UI](https://ui.effect.website/) (`@effect/ui` + `@effect/ui-kit`) once it is publicly published as a stable release on npm. These parts of it fit the factory's long-term AI-native frontend architecture:
>
> - its Elm Architecture per component
> - dependency injection through Effect `Layer`
> - built-in DevTools for AI agents
> - message-rewind inspection

## 5. Verification loop

Before committing any change in `/tools/software-factory-v1`:

1. Run `pnpm verify` from the repository root. It includes `software-factory-role-check` and `lint-md`.
2. Run Playwright E2E and visual regression tests for UI or full-stack changes.
3. Run `pnpm factory:sandbox:teardown` to confirm zero `.test-sandbox/` files leaked into `git status`.
