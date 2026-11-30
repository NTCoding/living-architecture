# Software Factory v1 — Approved Technical Architecture

Complete, self-contained technical architecture for `/tools/software-factory-v1`, incorporating all 7 approved architectural decisions (`d-1`, `d-2`, `d-3`, `d-5`, `d-6`, `d-7`, `d-8`).

## 1. Approved architectural decisions summary

| ID | Topic | Approved Decision |
| --- | --- | --- |
| `d-6` | Monorepo isolation | **Shared outer pnpm/Nx workspace** (`tools/software-factory-v1/packages/*/*` and `apps/*` added to root `pnpm-workspace.yaml`) so root `pnpm build`, `pnpm test`, `pnpm lint`, and `pnpm verify` include the factory automatically, while keeping `@software-factory/*` runtime code 100% decoupled from `@living-architecture/*`. |
| `d-1` | Frontend role enforcement | **Full `.riviere/` role enforcement** across all 5 subdomains plus `apps/bff`, `apps/cli`, AND `apps/web` (via `tools/software-factory-v1/.riviere/configurations/web-app.ts`). |
| `d-5` | V1 write boundary | **Planning is read-write** (create epic, edit 6 Markdown docs, create/reply/resolve inline threads, advance/approve stages in `marker.yml`) paired with standalone `apps/cli` (`factory-plan`). **GitHub tickets and Mastra execution runs are strictly read-only**. |
| `d-7` | Thread & edit persistence | **Per-epic Git-versioned sidecar** (`tools/software-factory-v1/artifacts/planning/PRDs/<slug>/threads.yml`) with resilient `TextPassageAnchor` (`quote`, `prefix`, `suffix`, `headingPath`) that preserves and renders original quoted text + section heading when detached. |
| `d-2` | Collaborative PRD editor | **TipTap (ProseMirror)** (`@tiptap/react`) with normalized Markdown serializer, `Rich \| Source Markdown` toggle, ProseMirror Decoration highlights for comment threads, custom Agent Edit callout widget, and round-trip fidelity tests. |
| `d-8` | Frontend UI framework | **React 19 + Vite + Tailwind CSS v4** (with accessible Radix / React Aria headless primitives) sharing the outer workspace's installed frontend stack, plus a note in `tools/software-factory-v1/AGENTS.md` to review Effect UI once publicly published on npm. |
| `d-3` | Real-repo PRD migration | **Two stacked PRs**: PR #1 (`feat/software-factory-v1`) delivers the complete tool verified via `.test-sandbox/` + read-only live smoke test; Stacked PR #2 (`chore/software-factory-v1-migrate-prds`) migrates existing `docs/project/PRD/` into `tools/software-factory-v1/artifacts/planning/PRDs/`. |

## 2. Folder structure inside `/tools/software-factory-v1`

```text
tools/software-factory-v1/
├── AGENTS.md                              # Co-located AI-agent playbook & Effect UI watch item
├── README.md                              # Startup, modes, CLI, and standalone-repo extraction guide
├── .riviere/                              # Own role-enforcement config, roles, definitions
│   ├── role-enforcement.config.ts
│   ├── roles.ts
│   ├── configurations/
│   │   ├── domain-model.ts
│   │   ├── published-language.ts
│   │   ├── use-cases.ts
│   │   ├── bff-app.ts
│   │   ├── cli-app.ts
│   │   └── web-app.ts
│   └── role-definitions/
├── artifacts/
│   └── planning/
│       └── PRDs/                          # Git-versioned epic folders (<slug>/marker.yml + 6 .md + threads.yml)
├── docs/
│   ├── architecture/
│   │   └── ADR-001-folder-structure-and-roles.md
│   └── plan/                              # HANDOVER.md, PROGRESS.md, ARCH.md, TASKS.md, UX-SPEC.md, prototype HTML
├── packages/
│   ├── planning/
│   │   ├── published-language/            # @software-factory/planning-published-language
│   │   ├── domain-model/                  # @software-factory/planning-domain-model (browser-safe)
│   │   └── use-cases/                     # @software-factory/planning-use-cases
│   ├── issue-tracking/
│   │   ├── published-language/            # @software-factory/issue-tracking-published-language
│   │   ├── domain-model/                  # @software-factory/issue-tracking-domain-model (browser-safe)
│   │   └── use-cases/                     # @software-factory/issue-tracking-use-cases
│   ├── execution-telemetry/
│   │   ├── published-language/            # @software-factory/execution-telemetry-published-language
│   │   ├── domain-model/                  # @software-factory/execution-telemetry-domain-model (browser-safe)
│   │   └── use-cases/                     # @software-factory/execution-telemetry-use-cases
│   ├── kanban-boards/
│   │   ├── published-language/            # @software-factory/kanban-boards-published-language
│   │   ├── domain-model/                  # @software-factory/kanban-boards-domain-model (browser-safe)
│   │   └── use-cases/                     # @software-factory/kanban-boards-use-cases
│   └── inbox/
│       ├── published-language/            # @software-factory/inbox-published-language
│       ├── domain-model/                  # @software-factory/inbox-domain-model (browser-safe)
│       └── use-cases/                     # @software-factory/inbox-use-cases
├── apps/
│   ├── web/                               # @software-factory/web (React 19 + Vite + Tailwind v4 + TipTap)
│   ├── bff/                               # @software-factory/bff (Node 24 + Hono HTTP/SSE + static web host)
│   └── cli/                               # @software-factory/cli (standalone factory-plan agent & operator CLI)
├── scripts/
│   ├── seed-sandbox.ts                    # Generates disposable .test-sandbox/
│   ├── teardown-sandbox.ts                # Deletes .test-sandbox/ and asserts clean git status
│   └── run-role-check.ts                  # Runs Rivière role-enforcement with configDir = tools/software-factory-v1
├── e2e/                                   # Playwright E2E + visual regression suite (local & bff sandbox modes)
└── .test-sandbox/                         # Gitignored disposable test repository data
```

## 3. Outer workspace wiring (`d-6`)

Minimal outer-repo integration so `pnpm build`, `pnpm test`, `pnpm lint`, and `pnpm verify` cover `@software-factory/*`:

1. **`pnpm-workspace.yaml`**: add `tools/software-factory-v1/packages/*/*`, `tools/software-factory-v1/apps/*`, and `!tools/software-factory-v1` (so the container folder does not collide with `tools/*`).
2. **Root `.riviere/role-enforcement.config.ts`**: list the `tools/software-factory-v1/...` packages under `unassignedPackages` so the outer config leaves them to `/tools/software-factory-v1/.riviere/role-enforcement.config.ts`.
3. **Root `project.json` & `package.json`**: add `software-factory-role-check` target (running `tsx tools/software-factory-v1/scripts/run-role-check.ts`) to `pnpm verify`, plus root convenience scripts (`factory:ui`, `factory:sandbox:seed`, `factory:sandbox:serve`, `factory:sandbox:teardown`).

## 4. Five DDD subdomains and pluggable ports

Every `published-language` and `domain-model` package is **browser-safe** (zero Node built-ins) so the browser runs the exact same domain rules in `local` mode as `apps/bff` and `apps/cli` run in `live` mode.

### 4.1 `packages/planning`

- **`published-language`**: `EpicSlug`, `EpicCode`, `PlanningStage` (10-stage closed union: `problem-definition`, `solution-exploration`, `prd-drafting`, `prd-approval`, `architecture-drafting`, `architecture-approval`, `dogfooding`, `delivery-planning`, `task-creation`, `planning-complete`), `PlanningDocumentType` (6-doc closed union: `problem-definition`, `solution-exploration`, `prd`, `architecture`, `dogfooding`, `delivery`), `TextPassageAnchor` (`quote`, `prefix`, `suffix`, `headingPath`), `CommentThreadSnapshot` (with `anchorState: 'attached' | 'detached'`), `AgentEditNoticeSnapshot`, `EpicSummary`.
- **`domain-model`**:
  - `Epic` aggregate root (stage transition rules, approval gates, `archiveState: 'active' | 'shipped'`, optional milestone link).
  - `PlanningDocument` entity (6 `.md` files, status, SHA-256 `revision` for optimistic concurrency).
  - `CommentThread` entity (anchored to `TextPassageAnchor`; when rewritten externally, marks `detached` while preserving original `quote`, `prefix`/`suffix`, and `headingPath`).
  - `AgentEditNotice` entity (`kind: 'applied' | 'proposed'`, `summary`, `acknowledged`).
  - `PlanningStorePort`:

```typescript
export interface PlanningStorePort {
  listEpics(): Promise<readonly EpicSnapshot[]>
  getEpic(slug: EpicSlug): Promise<EpicSnapshot | null>
  saveEpic(epic: EpicSnapshot): Promise<void>
  readDocument(slug: EpicSlug, docType: PlanningDocumentType): Promise<PlanningDocument | null>
  writeDocument(input: WritePlanningDocumentInput): Promise<WritePlanningDocumentResult>
  listThreads(slug: EpicSlug, docType?: PlanningDocumentType): Promise<readonly CommentThread[]>
  saveThread(thread: CommentThread): Promise<void>
  listAgentEdits(slug: EpicSlug, docType?: PlanningDocumentType): Promise<readonly AgentEditNotice[]>
  saveAgentEdit(notice: AgentEditNotice): Promise<void>
}
```

- **Adapters (`use-cases`)**:
  - `InMemoryPlanningAdapter` — unit/use-case tests.
  - `LocalStoragePlanningAdapter` — browser `localStorage` (`sf-v1:planning`), pre-seeded from canonical fixtures with `resetToFixtures()` for Phase 2 UI-first mode.
  - `GitFilesystemPlanningAdapter` — persists to `tools/software-factory-v1/artifacts/planning/PRDs/<slug>/` (configurable via `FACTORY_ARTIFACTS_DIR`): `marker.yml`, 6 `.md` files (atomic write + SHA-256 revision check returning `DocumentRevisionConflictError`), and `threads.yml` (`d-7`). Also reads legacy `archived/` and `notstarted/` PRD files cleanly.

### 4.2 `packages/issue-tracking`

- **`published-language`**: `TrackedTicket`, `ChangeRequest` (provider-neutral PR/MR), `MilestoneTicketGroup`, `IssueTrackerAvailability`.
- **`domain-model`**: `delivery.md` milestone parser (`### M1: ...` / `#### D1.1: ...` joined with tickets) and `IssueTrackerPort`:

```typescript
export interface IssueTrackerPort {
  listTicketsByMilestone(milestoneName: string): Promise<readonly TrackedTicket[]>
  listTicketsByNumbers(numbers: readonly number[]): Promise<readonly TrackedTicket[]>
  listOpenChangeRequests(): Promise<readonly ChangeRequest[]>
}
```

- **Adapters (`use-cases`)**:
  - `FixtureIssueTrackerAdapter` — deterministic JSON fixtures (browser-safe & `.test-sandbox/`).
  - `GitHubCliIssueTrackerAdapter` — wraps `gh` CLI via injected process runner, Zod validation, 30s TTL cache, and explicit `IssueTrackerUnavailableError` when offline/unauthenticated.

### 4.3 `packages/execution-telemetry`

- **`published-language`**: `ExecutionRunSummary`, `StepTiming`, `ReviewerVerdict`, `RunSpansAndTokens`, `RunToolCalls`, `RunTranscripts`.
- **`domain-model`**: step budget anomaly detection (default > 20m), Gantt timeline projection, and `ExecutionTelemetryPort`:

```typescript
export interface ExecutionTelemetryPort {
  listRunSummaries(): Promise<readonly ExecutionRunSummary[]>
  getRunSpansAndTokens(runId: RunId): Promise<RunSpansAndTokens>
  getRunToolCalls(runId: RunId): Promise<RunToolCalls>
  getRunTranscripts(runId: RunId, agentId?: string): Promise<RunTranscripts>
}
```

- **Adapters (`use-cases`)**:
  - `FixtureTelemetryAdapter` — browser-safe realistic fixtures (including 30m CodeRabbit anomaly, suspended blocker, spans, tool calls, transcripts).
  - `MastraSqliteTelemetryAdapter` — Node 24 built-in `node:sqlite` (`new DatabaseSync(dbPath, { readOnly: true })`) querying workflow snapshots, `mastra_ai_spans`, and `mastra_messages` without decoding truncated binary blobs and without acquiring write locks. Returns empty state gracefully when `.factory/mastra.db` does not exist.

### 4.4 `packages/kanban-boards`

- Independent board-visualisation subdomain importing only `published-language` contracts from `planning`, `issue-tracking`, and `execution-telemetry` (zero coupling to `inbox`).
- Owns `AllEpicsBoard` (`Planning | Backlog | In Progress`), `PlanningBoard` (`5-grouped` & `10-stage` projections), `ExecutionBoard` (`Queued | Implementing | AI Review | Human Review`), and `ShippedArchive`.
- Epic placement rule:
  - `archiveState === 'shipped'` → `ShippedArchive`
  - `stage !== 'planning-complete'` → `Planning`
  - `stage === 'planning-complete'` with active run or open/merged change request → `In Progress`
  - `stage === 'planning-complete'` with no execution activity → `Backlog`

### 4.5 `packages/inbox`

- Independent director attention & triage subdomain (zero coupling to `kanban-boards`).
- Owns `AttentionItem` discriminated union across the 4 attention kinds sorted by urgency (`execution-suspended` / `execution-anomaly` → `prd-agent-reply` → `stage-approval-ready` → `change-request-ready-for-review`), unread badge count, and `AttentionFeedPort`.

## 5. Three dedicated apps and Rivière configurations

### 5.1 `apps/web` (`web-app.ts`: `ui-page`, `ui-component`, `ui-client`, `ui-shell`)

- **AI-native Living CAD Design System (`apps/web/src/design-system/`)**:
  - W3C machine-readable `tokens.json` synced to `tokens.css` & Tailwind v4 `@theme`.
  - Automated anti-drift ESLint/Stylelint rules banning raw hex/rgb literals, hand-written `@keyframes`/`animation:`, and arbitrary border-radius overrides inside `apps/web/src/features/**`, so that all motion comes from the design system tokens and primitives.
  - Accessible closed-variant primitives built on Radix / React Aria (`CommandBar`, `CoordinateRuler`, `LayerRail`, `GlassPanel`, `CadCard`, `FlowNodeStrip`, `SegmentedControl`, `Button`, `StatusSignal`, `DataTable`, `Modal`, `EmptyState`, `ErrorNotice`).
  - Dev-only `/__design-system` Component Workbench route + Playwright `toHaveScreenshot()` baselines.
  - Co-located `apps/web/src/design-system/DESIGN-SYSTEM.md`.
- **Isolated vertical features (`apps/web/src/features/`)**: `epics-board`, `planning-board`, `epic-workspace` (TipTap + inline/detached threads + `Milestone Tickets`), `execution-board` (`TIMELINES | BOARD` + 3 lazy drawers), `shipped-archive`, `inbox`.
- **Dual runtime (`apps/web/src/runtime/`)**: `FactoryClient` implemented by `LocalFactoryClient` (`VITE_FACTORY_MODE=local`, zero server needed, with `RESET DEMO DATA`) and `HttpSseFactoryClient` (`VITE_FACTORY_MODE=bff`, live SSE + `409 Conflict` banner).

### 5.2 `apps/bff` (`bff-app.ts`: `http-entrypoint`, `http-response-formatter`, `sse-stream-entrypoint`, `main`)

- Node 24 + Hono (`@hono/node-server`) bound strictly to `127.0.0.1` (default port `4848`).
- Supports `--artifacts-dir`, `--mastra-db`, `--port`, `--issue-tracker github|fixture`, `--read-only`, and serves built `apps/web/dist`.
- Endpoints:
  - `GET /api/boards/all-epics`, `GET /api/boards/planning?grouping=5|10`, `GET /api/boards/execution`, `GET /api/boards/shipped`
  - `GET /api/inbox`
  - `GET /api/epics/:slug`, `POST /api/epics`, `POST /api/epics/:slug/stage`
  - `GET /api/epics/:slug/docs/:docType`, `PUT /api/epics/:slug/docs/:docType` (`409 Conflict` on stale revision)
  - `GET /api/epics/:slug/threads`, `POST /api/epics/:slug/threads`, `POST /api/epics/:slug/threads/:id/replies`, `POST /api/epics/:slug/threads/:id/resolve`, `POST /api/epics/:slug/threads/:id/reopen`
  - `POST /api/epics/:slug/agent-edits/:id/acknowledge`
  - `GET /api/epics/:slug/tickets`
  - `GET /api/runs`, `GET /api/runs/:runId/spans`, `GET /api/runs/:runId/tool-calls`, `GET /api/runs/:runId/transcripts`
  - `GET /api/events` (SSE pushing `planning-changed` & `telemetry-changed`)

### 5.3 `apps/cli` (`cli-app.ts`: `cli-entrypoint`, `cli-output-formatter`, `cli-response-writer`, `main`)

- Standalone `factory-plan` CLI wired directly to `packages/planning/use-cases`:
  - `factory-plan threads list [--epic <slug>] [--status open|resolved]`
  - `factory-plan threads reply <threadId> --epic <slug> "<message>"`
  - `factory-plan edit record --epic <slug> --doc <docType> --kind applied|proposed "<summary>"`
  - `factory-plan epics status`

## 6. Disposable test sandbox & 4-layer verification

- **`pnpm factory:sandbox:seed`**: creates gitignored `tools/software-factory-v1/.test-sandbox/` in < 1s containing 6 active + 3 archived PRDs (including open threads, a detached thread, and an unread agent edit), an authentic SQLite `.factory/mastra.db` (4 runs including `#409` 30m CodeRabbit anomaly & `#411` suspended blocker), and `mock-github.json`.
- **`pnpm factory:sandbox:serve`**: seeds (if needed) and runs `apps/bff` + `apps/web` pointed at `.test-sandbox/`.
- **`pnpm factory:sandbox:teardown`**: deletes `.test-sandbox/` and exits non-zero if `git status --porcelain` shows leaked test artefacts.
- **4-layer verification**:
  1. Static gates (`software-factory-role-check`, ESLint + anti-drift UI rules, `tsc --noEmit`, `knip`, `lint-md`).
  2. Vitest unit tests with **100% coverage** on all 5 subdomains (`published-language`, `domain-model`, `use-cases`).
  3. Hono `app.request(...)` BFF integration tests + `apps/cli` integration tests.
  4. Playwright E2E + visual regression snapshots (`1440×900` & `1280×800`) in BOTH `local` and `bff` sandbox modes.
