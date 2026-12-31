# Implementation progress of the Software Factory

Every task of this plan is done. [PR 600](https://github.com/NTCoding/living-architecture/pull/600) contains all of it, including phase 7.

## Tracking links

- **Branch**: `software_factory_implementation_plan` ([PR 600](https://github.com/NTCoding/living-architecture/pull/600))
- **GitHub Tracking Issue**: [Issue 601](https://github.com/NTCoding/living-architecture/issues/601)

## Tasks

[`TASKS.md`](./TASKS.md) describes each task.

### Phase 0: the workspace and the quality gates

- [x] **Task 0.1**. The tool in the pnpm and Nx workspace
- [x] **Task 0.2**. The role check of the tool in `pnpm verify`

### Phase 1: the 5 subdomains

- [x] **Task 1.1**. `packages/planning`
- [x] **Task 1.2**. `packages/issue-tracking` and `packages/execution-telemetry`
- [x] **Task 1.3**. `packages/kanban-boards` and `packages/inbox`

### Phase 2: the design system and the page

- [x] **Task 2.1**. The Living CAD design system and the shell of the app
- [x] **Task 2.2**. The boards and the inbox
- [x] **Task 2.3**. The page of an epic
- [x] **Task 2.4**. The In Progress board

### Phase 3: plans in files

- [x] **Task 3.1**. The plans in `artifacts/planning/PRDs/<slug>/`
- [x] **Task 3.2**. `factory-plan` in `apps/cli`

### Phase 4: GitHub and the run database

- [x] **Task 4.1**. The issues and pull requests from `gh`
- [x] **Task 4.2**. The runs from the Mastra database

### Phase 5: the server

- [x] **Task 5.1**. `apps/bff`
- [x] **Task 5.2**. Live updates on the page

### Phase 6: the sandbox and the browser tests

- [x] **Task 6.1**. The sandbox scripts
- [x] **Task 6.2**. The browser tests
- [x] **Task 6.3**. The final checks and the README

### Phase 7: the real plans

- [x] **Task 7.1**. The plans moved from `docs/project/PRD/` into `artifacts/planning/PRDs/`
- [x] **Task 7.2**. A check of the page on the real plans

Phase 7 was planned as a pull request of its own. It's part of PR 600 now, because the factory can't replace the old workflow without the real plans.

## Added to the plan

The plan didn't include everything that the old workflow did. These things were added in PR 600:

- An issue on GitHub for each deliverable
- Builds that you start and decide on from the page
- Pull requests for a finished plan
- The instructions of the old planning stages
- The deletion of `dev-workflow-v2`
