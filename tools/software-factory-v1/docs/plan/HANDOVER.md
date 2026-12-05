# Software Factory v1 — Agent Handover Entrypoint

Use this single document to execute the approved Software Factory v1 implementation plan across any AI agent and any harness.

## Quick start (what to do right now)

1. Read [`PROGRESS.md`](./PROGRESS.md) and locate the **first unchecked task** (`- [ ]`).
2. Read that task's exact specification, deliverables, acceptance criteria, and verification commands in [`TASKS.md`](./TASKS.md).
3. Read the relevant sections of:
   - [`../AGENTS.md`](../../AGENTS.md) (co-located factory engineering & design-system rules)
   - [`ARCH.md`](./ARCH.md) (approved technical architecture, subdomains, ports, API, and all 7 decisions)
   - [`UX-SPEC.md`](./UX-SPEC.md) and [`living-cad-prototype.html`](./living-cad-prototype.html) (for any Phase 2 or UI/E2E task)
4. Implement the task cleanly following every convention and architectural rule.
5. Verify the task completely:
   - Run the task-specific tests/checks listed in `TASKS.md`.
   - Run root `pnpm verify` (must pass with zero errors and zero warnings).
   - If the task touches `.test-sandbox/`, run `pnpm factory:sandbox:teardown` before committing so `git status` is spotless.
6. Update progress and push:
   - Mark the completed task `- [x]` in [`PROGRESS.md`](./PROGRESS.md) (and record the commit SHA or brief note if helpful).
   - Commit atomically on the active branch (`software_factory_implementation_plan` for PR #1 Phases 0–6; `chore/software-factory-v1-migrate-prds` stacked on PR #1 for Phase 7).
   - Push to the Draft PR (`git push`).
   - Mirror the completed checkbox on the GitHub Tracking Issue recorded at the top of [`PROGRESS.md`](./PROGRESS.md) (using `gh issue edit`), and post a concise phase summary comment whenever a phase finishes.

## Special non-blocking milestone rule (end of Phase 2)

As soon as **Task 2.4** passes `pnpm verify` and is pushed to the Draft PR:

1. Post a clear notification (in your response to Nick AND as a comment on the GitHub Tracking Issue) explaining that the **complete Living CAD UI is now live to test locally** in `localStorage` mode via `pnpm nx serve @software-factory/web`.
2. **Do NOT stop or block waiting for Nick to finish testing.** Continue straight into Phase 3 if asked to keep going (or hand back cleanly if asked to execute one task at a time).

## Plan document index

| Document | Role |
| --- | --- |
| [`HANDOVER.md`](./HANDOVER.md) | This entrypoint and 6-step execution loop |
| [`PROGRESS.md`](./PROGRESS.md) | Live source-of-truth task checklist, PR URL, and GitHub Tracking Issue URL |
| [`ARCH.md`](./ARCH.md) | Approved technical architecture, 5 subdomains, 3 apps, ports, BFF API, sandbox, and 7 decisions |
| [`TASKS.md`](./TASKS.md) | Complete task-by-task deliverables, acceptance criteria, and verification commands (Tasks 0.1–7.2) |
| [`UX-SPEC.md`](./UX-SPEC.md) | Approved Living CAD UX specification |
| [`living-cad-prototype.html`](./living-cad-prototype.html) | Interactive HTML/CSS flagship visual reference for all 6 screens |
| [`../../AGENTS.md`](../../AGENTS.md) | Factory-local conventions, Rivière rules, anti-drift design system rules, and Effect UI review note |
