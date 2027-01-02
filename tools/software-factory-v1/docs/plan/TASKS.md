# Software Factory v1 — Detailed Implementation Tasks

Self-contained task specifications for PR #1 (Phases 0–6) and Stacked PR #2 (Phase 7). Always read [`HANDOVER.md`](./HANDOVER.md), [`PROGRESS.md`](./PROGRESS.md), [`ARCH.md`](./ARCH.md), and [`../../AGENTS.md`](../../AGENTS.md) before starting a task.

---

## PR #1: Phase 0 — Workspace wiring, scaffold, and `.riviere` quality gates

### Task 0.1 — Wire workspace, open Draft PR, and create GitHub Tracking Issue

- **Goal**: Integrate `/tools/software-factory-v1` into the outer pnpm/Nx workspace (`d-6`, Option 2) so root `pnpm build`, `pnpm test`, `pnpm lint`, and `pnpm verify` include the factory automatically, while opening the Draft PR and GitHub Tracking Issue.
- **Deliverables**:
  - Update root `pnpm-workspace.yaml` to include `tools/software-factory-v1/packages/*/*` and `tools/software-factory-v1/apps/*` and exclude `!tools/software-factory-v1` from `tools/*`.
  - Create `tools/software-factory-v1/artifacts/planning/PRDs/.gitkeep` and `tools/software-factory-v1/docs/architecture/ADR-001-folder-structure-and-roles.md`.
  - Add `tools/software-factory-v1/.test-sandbox/` to `.gitignore`.
  - Add root scripts to `package.json`: `factory:ui`, `factory:sandbox:seed`, `factory:sandbox:serve`, `factory:sandbox:teardown`.
  - Update Draft PR `software_factory_implementation_plan` and create 1 GitHub Tracking Issue (`Software Factory v1 — Implementation Tracker`) containing the executive summary, link to `tools/software-factory-v1/docs/plan/HANDOVER.md` and the Draft PR, and the mirrored task checklist. Record both URLs at the top of `PROGRESS.md`.
- **Verification**:
  - `pnpm install`
  - `pnpm verify`
- **Acceptance criteria**:
  - Root `pnpm verify` is green; Draft PR and GitHub Tracking Issue URLs are recorded in `PROGRESS.md`.

### Task 0.2 — Configure local `.riviere/` role enforcement and wire into root `pnpm verify`

- **Goal**: Give `/tools/software-factory-v1` its own executable Rivière role enforcement covering all 5 subdomains plus `apps/bff`, `apps/cli`, and `apps/web` (`d-1`).
- **Deliverables**:
  - `tools/software-factory-v1/.riviere/role-enforcement.config.ts`, `roles.ts`, `configurations/` (`domain-model.ts`, `published-language.ts`, `use-cases.ts`, `bff-app.ts`, `cli-app.ts`, `web-app.ts`), and `role-definitions/*.md`.
  - Keep `tools/software-factory-v1/docs/architecture/ADR-001-folder-structure-and-roles.md` 100% aligned with `.riviere/role-enforcement.config.ts`.
  - `tools/software-factory-v1/scripts/run-role-check.ts` running Rivière role enforcement with `configDir = tools/software-factory-v1`.
  - Register `software-factory-role-check` in root `project.json` and include it in root `pnpm verify`; ensure root `.riviere/role-enforcement.config.ts` marks `@software-factory/*` packages as unassigned in the outer config so the local config owns them.
- **Verification**:
  - `pnpm verify`
  - Temporarily test that an unannotated export or cross-feature import inside `tools/software-factory-v1/` causes `software-factory-role-check` to fail, then revert.
- **Acceptance criteria**:
  - Both outer `role-check` and `software-factory-role-check` run in `pnpm verify` with zero errors.

---

## PR #1: Phase 1 — Five DDD subdomains, ports, and browser-safe adapters

### Task 1.1 — Implement `packages/planning` (`published-language`, `domain-model`, `use-cases`)

- **Goal**: Build the complete browser-safe Planning subdomain plus `InMemory` and `LocalStorage` adapters and canonical demo fixtures.
- **Deliverables**:
  - `@software-factory/planning-published-language`: Zod schemas & types for `EpicSlug`, `EpicCode`, `PlanningStage` (10 closed stages), `PlanningDocumentType` (6 closed docs), `TextPassageAnchor` (`quote`, `prefix`, `suffix`, `headingPath`), `CommentThreadSnapshot` (including `anchorState: 'attached' | 'detached'`), `AgentEditNoticeSnapshot`, `EpicSummary`.
  - `@software-factory/planning-domain-model`: `Epic` aggregate (valid stage transitions, approvals, shipping), `PlanningDocument` (SHA-256 `revision` optimistic concurrency), `CommentThread` (preserving original `quote`, `prefix`/`suffix`, and `headingPath` when detached), `AgentEditNotice`, and `PlanningStorePort`.
  - `@software-factory/planning-use-cases`: `ListEpics`, `GetEpicWorkspace`, `CreateEpic`, `TransitionEpicStage`, `ReadPlanningDocument`, `WritePlanningDocument`, `ListCommentThreads`, `CreateCommentThread`, `ReplyToCommentThread`, `ResolveCommentThread`, `ReopenCommentThread`, `RecordAgentEdit`, `AcknowledgeAgentEdit`, plus `InMemoryPlanningAdapter`, `LocalStoragePlanningAdapter` (versioned key `sf-v1:planning`, `resetToFixtures()`), and canonical demo fixtures matching `living-cad-prototype.html` (including 1 detached thread fixture).
- **Verification**:
  - `pnpm nx test @software-factory/planning-published-language`
  - `pnpm nx test @software-factory/planning-domain-model`
  - `pnpm nx test @software-factory/planning-use-cases`
  - `pnpm verify`
- **Acceptance criteria**:
  - 100% Vitest coverage; zero Node imports in `published-language` and `domain-model`; optimistic conflict and detached-thread context preservation tested; passes `software-factory-role-check`.

### Task 1.2 — Implement `packages/issue-tracking` and `packages/execution-telemetry` (Fixture adapters)

- **Goal**: Build the two read-only external-integration subdomains with browser-safe domain models, published languages, ports, and fixture adapters.
- **Deliverables**:
  - `@software-factory/issue-tracking-{published-language,domain-model,use-cases}`: `TrackedTicket`, `ChangeRequest`, `MilestoneTicketGroup`, `delivery.md` milestone parser (`### M1: ...` / `#### D1.1: ...`), `IssueTrackerPort`, `GetEpicMilestoneTickets`, `FixtureIssueTrackerAdapter`.
  - `@software-factory/execution-telemetry-{published-language,domain-model,use-cases}`: `ExecutionRunSummary`, `StepTiming`, `ReviewerVerdict`, `RunSpansAndTokens`, `RunToolCalls`, `RunTranscripts`, step anomaly classifier (> 20m budget), `ExecutionTelemetryPort`, progressive-disclosure queries (`ListExecutionRuns`, `GetRunSpansAndTokens`, `GetRunToolCalls`, `GetRunTranscripts`), `FixtureTelemetryAdapter` (including `#409` 30m CodeRabbit anomaly and `#411` suspended blocker).
- **Verification**:
  - `pnpm test`
  - `pnpm verify`
- **Acceptance criteria**:
  - 100% Vitest coverage across all 6 packages; browser-safe; passes `software-factory-role-check`.

### Task 1.3 — Implement `packages/kanban-boards` and `packages/inbox`

- **Goal**: Build the two independent domain capabilities (`kanban-boards` and `inbox`) with zero cross-coupling between them.
- **Deliverables**:
  - `@software-factory/kanban-boards-{published-language,domain-model,use-cases}`: `AllEpicsBoard` (`Planning | Backlog | In Progress`), `PlanningBoard` (`5-grouped` and `10-stage` projections), `ExecutionBoard` (`Queued | Implementing | AI Review | Human Review`), `ShippedArchive`, narrow read ports, and queries (`GetAllEpicsBoard`, `GetPlanningBoard`, `GetExecutionBoard`, `GetShippedArchive`).
  - `@software-factory/inbox-{published-language,domain-model,use-cases}`: `AttentionItem` discriminated union across all 4 attention kinds, urgency ranking & unread counting rules, `AttentionFeedPort`, `GetInbox` query, and thin feed adapters over `planning`, `issue-tracking`, and `execution-telemetry` snapshots.
- **Verification**:
  - `pnpm test`
  - `pnpm verify`
- **Acceptance criteria**:
  - 100% Vitest coverage; zero imports between `kanban-boards` and `inbox`; passes `software-factory-role-check`.

---

## PR #1: Phase 2 — AI-native Design System and complete Living CAD UI (`apps/web`, LocalStorage mode)

### Task 2.1 — AI-native Living CAD Design System, anti-drift lint guards, and app shell

- **Goal**: Build `apps/web` (`React 19 + Vite + Tailwind CSS v4 + React Router`) with modern AI-native design-system foundations so future agents produce 100% visually consistent UI.
- **Deliverables**:
  - Machine-readable W3C design tokens (`apps/web/src/design-system/tokens.json` + synced `tokens.css` & Tailwind v4 `@theme`) implementing every token in `UX-SPEC.md` and `living-cad-prototype.html`.
  - Bundled typography (`Space Grotesk`, `Inter`, `IBM Plex Mono`).
  - Automated anti-drift ESLint/Stylelint rules forbidding raw hex/rgb literals, hand-written `@keyframes`/`animation:`, and arbitrary border-radius overrides inside `apps/web/src/features/**`, so that all motion comes from the design system tokens and primitives.
  - Accessible closed-variant primitives built on Radix / React Aria: `CommandBar`, `CoordinateRuler`, `LayerRail`, `GlassPanel`, `CadCard` (corner `+` crosshairs), `FlowNodeStrip` (static 6-node SVG), `SegmentedControl`, `Button`, `StatusSignal`, `DataTable`, `Modal`, `EmptyState`, `ErrorNotice`.
  - Dev-only `/__design-system` Component Workbench route showcasing all primitives across all states.
  - Co-located `apps/web/src/design-system/DESIGN-SYSTEM.md` guide for future AI agents.
  - `FactoryClient` port + `LocalFactoryClient` wired in `apps/web/src/shell/` (with `RESET DEMO DATA` button in `local` mode).
- **Verification**:
  - `pnpm nx build @software-factory/web`
  - `pnpm nx test @software-factory/web`
  - `pnpm verify`
- **Acceptance criteria**:
  - Renders cleanly at `1440×900` and `1280×800`; a working indicator shows a running job, and nothing else animates; anti-drift lint rejects raw hex or hand-written `@keyframes` inside `features/`; passes `software-factory-role-check`.

### Task 2.2 — All Epics, Planning Board (`5/10`), Shipped Archive, and Inbox

- **Goal**: Implement the four board and triage views backed by `packages/kanban-boards` and `packages/inbox` via `FactoryClient`.
- **Deliverables**:
  - `epics-board` (`/`): 3 active columns (`Planning | Backlog | In Progress`), 6-node `FlowNodeStrip` cards, `+ New Epic` modal creating epics and navigating to the new workspace.
  - `planning-board` (`/planning`): `5 GROUPED` default view + `ALL 10 STAGES` horizontal-scroll toggle.
  - `shipped-archive` (`/shipped`): completed epics table with merged ratios and links to archived PRDs.
  - `inbox` (`/inbox`): dedicated page opened from top-right icon-only tray, grouping all 4 attention categories with direct deep links.
- **Verification**:
  - `pnpm nx test @software-factory/web`
  - `pnpm verify`
- **Acceptance criteria**:
  - React Testing Library specs verify all 4 screens, `5/10` toggle, epic creation, and inbox deep-linking.

### Task 2.3 — Epic Workspace: TipTap Collaborative PRD Editor & `Milestone Tickets`

- **Goal**: Build the collaborative PRD workspace with TipTap (`d-2`), inline & detached comment threads (`d-7`), agent edit callouts, and milestone tickets.
- **Deliverables**:
  - `epic-workspace` (`/epics/:slug`): header with epic code, title, contextual stage approval button (`Approve PRD` / `Approve Architecture`), and `PLANNING DOCS (6)` / `MILESTONE TICKETS` tabs.
  - Independent collapsible 6-doc inner rail (`‹` / `›`).
  - `@tiptap/react` editor capped at `680px` reading measure, normalized Markdown serializer, `Rich | Source Markdown` toggle, debounced autosave, `SAVED / SAVING / CONFLICT` indicator, and conflict banner.
  - Right-margin inline comment thread panel: select text → `+ Comment` → ProseMirror Decoration highlight + margin thread card (`Reply`, `Resolve`, `Reopen`).
  - **Detached threads section**: preserves and displays the original quoted passage (`prefix + quote + suffix`) and original section heading (`§ headingPath`) on every detached thread.
  - Teal `Agent edit applied / proposed` callout boxes (`Acknowledge`).
  - `Milestone Tickets` tab rendering `delivery.md` milestone groups (`M1`, `M2`, ...), merged totals, GitHub ticket links, PR badges, and active Mastra step.
- **Verification**:
  - `pnpm nx test @software-factory/web`
  - `pnpm verify`
- **Acceptance criteria**:
  - Component tests verify TipTap editing, `Rich | Source Markdown` persistence, inline thread create/reply/resolve, detached thread original-quote display, acknowledging agent edits, and switching to `Milestone Tickets`.

### Task 2.4 — In Progress Board: Precision Timing Ruler & Progressive-Disclosure Telemetry

- **Goal**: Implement the read-only execution monitor (`TIMELINES` + `BOARD` + 3 lazy telemetry drawers) and post the non-blocking UI preview notification.
- **Deliverables**:
  - `execution-board` (`/in-progress`): `TIMELINES | BOARD` segmented toggle + optional epic filter.
  - `TIMELINES` view: precision X-axis time scale, proportional 6-segment Gantt bars highlighting anomalies (> 20m) in crimson/amber, reviewer verdicts (`arch`, `code-review`, `bugs`, `coderabbit`), GitHub Issue & PR links.
  - Progressive-disclosure buttons (`Inspect Spans & Tokens`, `Load Tool Calls`, `Load Agent Transcripts`) lazily fetching deep telemetry only on click.
  - `BOARD` view: 4-column read-only Kanban (`Queued | Implementing | AI Review | Human Review`).
- **Verification**:
  - `pnpm nx test @software-factory/web`
  - `pnpm verify`
- **Acceptance criteria**:
  - Tests prove deep telemetry methods are NOT called on initial render and ARE called lazily on click.
  - **Non-blocking notification**: push to Draft PR, notify Nick (in chat + GitHub Tracking Issue) that the full Living CAD UI is live to test via `pnpm nx serve @software-factory/web`, and **proceed straight into Phase 3 without blocking**.

---

## PR #1: Phase 3 — Git-Filesystem Planning adapter and standalone `apps/cli`

### Task 3.1 — Implement `GitFilesystemPlanningAdapter`

- **Goal**: Persist Planning state as Git-versioned files in `tools/software-factory-v1/artifacts/planning/PRDs/<slug>/` (configurable via `FACTORY_ARTIFACTS_DIR`).
- **Deliverables**:
  - Reads/writes `marker.yml`, all 6 `.md` files (atomic temp-file + rename with SHA-256 revision check returning `DocumentRevisionConflictError`), and `threads.yml` (`d-7`).
  - Backward-compatible read support for legacy `archived/` and `notstarted/` PRD files.
  - TipTap Markdown round-trip fidelity test suite run against real existing repository PRDs (`docs/project/PRD/riviere-extraction-workflows-v1/PRD.md`).
- **Verification**:
  - `pnpm nx test @software-factory/planning-use-cases`
  - `pnpm verify`
- **Acceptance criteria**:
  - 100% Vitest coverage using temp directories; concurrent conflict, round-trip fidelity, and legacy compatibility tests pass.

### Task 3.2 — Build standalone `apps/cli` (`factory-plan`)

- **Goal**: Create a dedicated CLI app under `.riviere/configurations/cli-app.ts` so AI agents and operators collaborate on planning threads without touching raw files.
- **Deliverables**:
  - Commands in `apps/cli/src/features/`:
    - `factory-plan threads list [--epic <slug>] [--status open|resolved]`
    - `factory-plan threads reply <threadId> --epic <slug> "<message>"`
    - `factory-plan edit record --epic <slug> --doc <docType> --kind applied|proposed "<summary>"`
    - `factory-plan epics status`
- **Verification**:
  - `pnpm nx test @software-factory/cli`
  - `pnpm verify`
- **Acceptance criteria**:
  - Unit & integration tests pass against a temp artifacts directory; passes `software-factory-role-check`.

---

## PR #1: Phase 4 — Read-only GitHub CLI and Mastra SQLite adapters

### Task 4.1 — Implement `GitHubCliIssueTrackerAdapter`

- **Goal**: Fetch live read-only GitHub issues and pull requests behind `IssueTrackerPort`.
- **Deliverables**:
  - External client wrapping `gh` CLI calls via injected process runner, Zod parsing into `TrackedTicket` / `ChangeRequest`, 30s TTL cache + manual refresh, and explicit `IssueTrackerUnavailableError` when offline or unauthenticated.
- **Verification**:
  - `pnpm nx test @software-factory/issue-tracking-use-cases`
  - `pnpm verify`
- **Acceptance criteria**:
  - 100% Vitest coverage with recorded JSON fixtures; zero live network calls in tests.

### Task 4.2 — Implement `MastraSqliteTelemetryAdapter`

- **Goal**: Read live Mastra workflow runs, step timings, reviewer verdicts, and lazy deep telemetry from `.factory/mastra.db`.
- **Deliverables**:
  - Read-only SQLite client using Node 24's built-in `node:sqlite` (`new DatabaseSync(dbPath, { readOnly: true })`).
  - Summary query over workflow snapshots + `mastra_ai_spans`, plus lazy queries for spans/tokens, tool calls, and `mastra_messages` transcripts (without decoding truncated binary blobs).
  - Graceful empty state when `.factory/mastra.db` is absent.
- **Verification**:
  - `pnpm nx test @software-factory/execution-telemetry-use-cases`
  - `pnpm verify`
- **Acceptance criteria**:
  - 100% Vitest coverage against real temp SQLite databases with authentic Mastra schemas; verifies zero write locks.

---

## PR #1: Phase 5 — Backend-For-Frontend (`apps/bff`) and live UI integration

### Task 5.1 — Build `apps/bff` (Hono REST API, SSE file/DB watcher, static asset host)

- **Goal**: Expose all 5 subdomains over localhost HTTP + SSE and serve built `apps/web/dist` from one command.
- **Deliverables**:
  - Hono REST routes matching `ARCH.md` Section 5.2 under `.riviere/configurations/bff-app.ts` with Zod validation and structured JSON errors (`400`, `404`, `409`, `503`).
  - `GET /api/events` SSE endpoint watching `artifacts/planning/PRDs/` for file changes and polling `.factory/mastra.db` mtime (every 3s).
  - Composition root (`apps/bff/src/shell/main.ts`) supporting `--artifacts-dir`, `--mastra-db`, `--port`, `--issue-tracker github|fixture`, `--read-only`, bound strictly to `127.0.0.1`.
  - Static asset serving of `apps/web/dist`.
- **Verification**:
  - `pnpm nx test @software-factory/bff`
  - `pnpm verify`
- **Acceptance criteria**:
  - Hono `app.request(...)` integration tests cover every route, `409` conflicts, `--read-only` guard, and SSE broadcasts; passes `software-factory-role-check`.

### Task 5.2 — Wire `HttpSseFactoryClient` into `apps/web`

- **Goal**: Connect `apps/web` to `apps/bff` with live SSE refreshes and optimistic conflict handling while preserving `local` mode.
- **Deliverables**:
  - `HttpSseFactoryClient` implementing `FactoryClient` with Zod response parsing and `EventSource('/api/events')` auto-reconnect.
  - Conflict resolution banner on `409 Conflict` (`Reload latest` or `Copy your draft`).
  - Vite dev proxy (`/api` → `127.0.0.1:4848`).
- **Verification**:
  - `pnpm nx test @software-factory/web`
  - `pnpm verify`
- **Acceptance criteria**:
  - Editing a `.md` file on disk or running `factory-plan threads reply` via `apps/cli` updates the open browser view automatically within 1 second.

---

## PR #1: Phase 6 — Test sandbox scripts, Playwright E2E suite, and PR #1 readiness

### Task 6.1 — Build `sandbox:seed`, `sandbox:serve`, and `sandbox:teardown` scripts

- **Goal**: Provide instant, disposable, realistic end-to-end test data and spotless teardown.
- **Deliverables**:
  - `tools/software-factory-v1/scripts/seed-sandbox.ts` creating `.test-sandbox/artifacts/planning/PRDs/` (6 active epics + 3 archived PRDs + open & detached threads + unread agent edit), `.test-sandbox/.factory/mastra.db` (authentic SQLite schema with 4 runs including `#409` 30m anomaly & `#411` suspended blocker), and `.test-sandbox/.factory/mock-github.json`.
  - `tools/software-factory-v1/scripts/teardown-sandbox.ts` removing `.test-sandbox/` and failing non-zero if `git status --porcelain` shows leaked test files.
- **Verification**:
  - `pnpm factory:sandbox:seed && pnpm factory:sandbox:teardown`
- **Acceptance criteria**:
  - `sandbox:seed` finishes in < 1s; `sandbox:serve` launches a rich working app; `sandbox:teardown` leaves `git status` spotless.

### Task 6.2 — Full Playwright E2E and visual regression suite (`local` and `bff` sandbox modes)

- **Goal**: Automated browser and visual regression verification across all approved views and user journeys.
- **Deliverables**:
  - Playwright suite in `tools/software-factory-v1/e2e/` running against both `apps/web` (`local` mode) and full stack (`apps/bff` + `apps/web` on `.test-sandbox/`).
  - Covers all 6 screens, `/__design-system` visual snapshots, `5/10` toggle, dual collapsible rails, TipTap Markdown edit + reload persistence, inline thread create/reply/resolve, detached thread original-quote/heading display, `apps/cli` SSE reply arrival, `Approve PRD`, `Milestone Tickets`, `TIMELINES/BOARD` toggle, lazy loading of all 3 telemetry drawers, and zero console/page errors at `1440×900` and `1280×800`.
- **Verification**:
  - Run Playwright E2E suite in both modes.
  - `pnpm factory:sandbox:teardown`
- **Acceptance criteria**:
  - 100% deterministic Playwright pass with 0 console/page errors.

### Task 6.3 — Final PR #1 verification gate, live read-only smoke test, and PR hygiene

- **Goal**: Confirm PR #1 passes every Living Architecture quality gate cleanly and is ready for review.
- **Deliverables**:
  - Run `pnpm verify` (covering both outer repo and `@software-factory/*`, including `software-factory-role-check`).
  - Run Playwright E2E + visual snapshot suite.
  - Run `pnpm factory:sandbox:teardown`.
  - Run read-only live smoke test (`apps/bff --artifacts-dir docs/project/PRD --read-only`) confirming existing PRDs render cleanly with zero file mutations.
  - Write `tools/software-factory-v1/README.md` covering startup commands, `local` / `sandbox` / `live` modes, `apps/cli` (`factory-plan`), and how to extract `/tools/software-factory-v1` into its own Git repository.
  - Mark PR #1 ready for review and update the GitHub Tracking Issue.
- **Verification**:
  - `pnpm verify`
  - `git status`
- **Acceptance criteria**:
  - Root `pnpm verify`, factory E2E, and `sandbox:teardown` all pass with zero errors and clean `git status`.

---

## Stacked PR #2: Phase 7 — Real-repo PRD data migration

*(Branch `chore/software-factory-v1-migrate-prds`, stacked directly on PR #1.)*

### Task 7.1 — Migrate existing `docs/project/PRD/` into `tools/software-factory-v1/artifacts/planning/PRDs/`

- **Goal**: Move real Living Architecture PRDs into `/tools/software-factory-v1/artifacts/planning/PRDs/` preserving Git rename history.
- **Deliverables**:
  - Branch `chore/software-factory-v1-migrate-prds` off PR #1.
  - Run `pnpm factory:sandbox:teardown` first to confirm zero test data remains.
  - Move `docs/project/PRD/` contents (`riviere-extraction-workflows-v1/`, `phase-13-extraction-workflows/`, `archived/`, `notstarted/`) into `tools/software-factory-v1/artifacts/planning/PRDs/` using `git mv`.
  - Update path references in `AGENTS.md` or workflow scripts that referenced `docs/project/PRD/`.
- **Verification**:
  - `pnpm verify`
- **Acceptance criteria**:
  - Git preserves rename history; root `pnpm verify` is green.

### Task 7.2 — Live verification of migrated PRDs and Stacked PR #2 readiness

- **Goal**: Confirm all migrated real PRDs, live GitHub issues, and `.factory/mastra.db` render cleanly in the factory.
- **Deliverables**:
  - Start `pnpm factory:ui` against `tools/software-factory-v1/artifacts/planning/PRDs/` and run a smoke verification across all 6 screens.
  - Open Stacked PR #2 targeting PR #1's branch (or `main` if PR #1 is already merged) and update the GitHub Tracking Issue.
- **Verification**:
  - `pnpm verify`
- **Acceptance criteria**:
  - Every migrated PRD loads cleanly with zero errors; Stacked PR #2 is ready for review.
