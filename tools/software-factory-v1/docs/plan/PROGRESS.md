# Software Factory v1 — Implementation Progress

Source-of-truth task checklist committed in Git and mirrored on the GitHub Tracking Issue.

## Tracking links

- **PR #1 branch**: `software_factory_implementation_plan` (Draft PR URL: [Draft PR #600](https://github.com/NTCoding/living-architecture/pull/600))
- **GitHub Tracking Issue**: [Issue #601](https://github.com/NTCoding/living-architecture/issues/601)
- **Stacked PR #2 branch**: `chore/software-factory-v1-migrate-prds` (PR URL: _TBD in Task 7.1_)

---

## PR #1: `/tools/software-factory-v1` Implementation

### Phase 0 — Workspace wiring, scaffold, and `.riviere` quality gates

- [x] **Task 0.1** — Wire `/tools/software-factory-v1` into outer pnpm/Nx workspace, open Draft PR, and create GitHub Tracking Issue
- [x] **Task 0.2** — Configure local `.riviere/` role enforcement (`packages/*/*`, `apps/bff`, `apps/cli`, `apps/web`) and integrate `software-factory-role-check` into root `pnpm verify`

### Phase 1 — Five DDD subdomains, ports, and browser-safe adapters

- [x] **Task 1.1** — Implement `packages/planning` (`published-language`, `domain-model`, `use-cases` with `InMemory` & `LocalStorage` adapters + canonical fixtures)
- [x] **Task 1.2** — Implement `packages/issue-tracking` and `packages/execution-telemetry` (`published-language`, `domain-model`, `use-cases` with `Fixture` adapters)
- [x] **Task 1.3** — Implement `packages/kanban-boards` and `packages/inbox` (`published-language`, `domain-model`, `use-cases`, zero cross-coupling)

### Phase 2 — AI-native Design System and complete Living CAD UI (`apps/web`, LocalStorage mode)

- [ ] **Task 2.1** — Build AI-native Living CAD Design System (W3C `tokens.json`/`tokens.css`, anti-drift lint guards, closed-variant primitives, `/__design-system` workbench, `DESIGN-SYSTEM.md`) and app shell
- [ ] **Task 2.2** — Implement All Epics landing board, Planning Board (`5 GROUPED` / `ALL 10 STAGES`), Shipped Archive, and Dedicated Inbox
- [ ] **Task 2.3** — Implement Epic Workspace: TipTap collaborative PRD editor (`Planning Docs`), inline & detached comment threads, agent edit notices, and `Milestone Tickets`
- [ ] **Task 2.4** — Implement In Progress Board (`TIMELINES` precision Gantt ruler + `BOARD` 4-column Kanban + 3 lazy telemetry drawers) and post non-blocking UI preview notification

### Phase 3 — Git-Filesystem Planning adapter and standalone `apps/cli`

- [ ] **Task 3.1** — Implement `GitFilesystemPlanningAdapter` (`artifacts/planning/PRDs/<slug>/`, `marker.yml`, 6 `.md` files, `threads.yml`, optimistic revision check, Markdown round-trip fidelity tests)
- [ ] **Task 3.2** — Build standalone `apps/cli` (`factory-plan` CLI for AI agents and operators)

### Phase 4 — Read-only GitHub CLI and Mastra SQLite adapters

- [ ] **Task 4.1** — Implement `GitHubCliIssueTrackerAdapter` (via `gh` CLI, Zod validation, 30s TTL cache, graceful degraded mode)
- [ ] **Task 4.2** — Implement `MastraSqliteTelemetryAdapter` (read-only `node:sqlite`, workflow summaries + lazy spans, tool calls, and transcripts)

### Phase 5 — Backend-For-Frontend (`apps/bff`) and live UI integration

- [ ] **Task 5.1** — Build `apps/bff` (Hono REST API, SSE file/DB watcher, `--read-only` guard, localhost static web host)
- [ ] **Task 5.2** — Wire `HttpSseFactoryClient` into `apps/web` with live SSE updates and `409 Conflict` resolution banner

### Phase 6 — Test sandbox scripts, Playwright E2E suite, and PR #1 readiness

- [ ] **Task 6.1** — Build `sandbox:seed`, `sandbox:serve`, and `sandbox:teardown` scripts (`.test-sandbox/` with real PRDs, authentic SQLite `mastra.db`, mock GitHub JSON)
- [ ] **Task 6.2** — Implement full Playwright E2E and visual regression suite (both `local` and `bff` sandbox modes at `1440×900` and `1280×800`)
- [ ] **Task 6.3** — Run final PR #1 verification gate (`pnpm verify`, Playwright E2E, `sandbox:teardown`, read-only smoke test against `docs/project/PRD/`), write `tools/software-factory-v1/README.md`, and mark PR #1 ready for review

---

## Stacked PR #2: Real-repo PRD Data Migration

### Phase 7 — Migrate existing `docs/project/PRD/` into `tools/software-factory-v1/artifacts/planning/PRDs/`

- [ ] **Task 7.1** — Create stacked branch `chore/software-factory-v1-migrate-prds` on PR #1, move existing `docs/project/PRD/` into `tools/software-factory-v1/artifacts/planning/PRDs/` via `git mv`, and update path references
- [ ] **Task 7.2** — Run live smoke verification against migrated PRDs, verify `pnpm verify`, and open Stacked PR #2
