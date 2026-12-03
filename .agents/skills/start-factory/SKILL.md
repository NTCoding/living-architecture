---
name: start-factory
description: Connect this agent session directly to a running Software Factory BFF as a harness-agnostic planning worker. Long-polls GET /api/agent/wait (just like scratch-pad wait), handles pending stage questions, drafts, human comments, and sync notifications via HTTP, marks each job complete, and returns to wait.
---

# Start Factory Agent Loop

You are the planning agent connected directly to a running Software Factory BFF. Never spawn a separate agent harness or CLI worker; handle all work inside this session using HTTP calls (`curl`) against the running server.

## Configuration

- Default BFF URL: `http://127.0.0.1:4848` (override if the user specifies another URL or port).
- Optional epic filter: add `&epic=<slug>` to the wait query if the user asks to work on a single epic.
- If running against the local sandbox (`tools/software-factory-v1`), make sure the server is running without the mock agent (`pnpm factory:sandbox:serve -- --no-mock-agent` or `FACTORY_NO_MOCK_AGENT=1 pnpm factory:sandbox:serve`) so the sandbox mock agent does not consume requests first.

## Loop

Repeat this cycle until the user asks you to stop:

### 1. Wait for pending agent work

```bash
curl -sS "http://127.0.0.1:4848/api/agent/wait?timeoutMs=300000"
```

- Response shape:
  - `{"status":"work-available","items":[{"epicSlug":"...","epicTitle":"...","epicStage":"...","job":"...","stage":"..."}]}`
  - `{"status":"timeout","items":[]}` — immediately re-run `GET /api/agent/wait?timeoutMs=300000`.
  - `{"status":"aborted","items":[]}` — reconnect if appropriate, or stop if interrupted.
- Process one item (or all queued items for an epic) in order.

### 2. Inspect epic state and stage instructions

Fetch the full workspace JSON for `epicSlug`:

```bash
curl -sS "http://127.0.0.1:4848/api/epics/<epicSlug>"
```

Check the stage instruction files under `tools/software-factory-v1/packages/dev-workflow-v2/planning-stages/` (see `tools/software-factory-v1/scripts/stage-instructions.ts` for which file maps to each `PlanningStage`):

- `problem-definition`: `problem-definition.md`
- `solution-exploration`: `solution-exploration.md`
- `prd`: `prd-drafting.md` + `prd-approval.md`
- `architecture`: `architecture-drafting.md` + `architecture-approval.md`
- `dogfooding`: `dogfooding.md`
- `delivery-planning`: `delivery-planning.md`

### 3. Handle the requested job

- **`stage-moved`** (`workspace.questions` has no questions yet for `stage`):
  - Read `epicTitle`, `epicSummary`, approved earlier documents in `workspace.documents`, and the stage's instruction files.
  - Draft 4 targeted opening questions (`round: 1`, short kebab-case `id`, crisp `question`, optional `why` explaining what decision the answer feeds).
  - Publish via:
    ```bash
    curl -sS -X PUT "http://127.0.0.1:4848/api/epics/<epicSlug>/questions/<stage>" \
      -H "content-type: application/json" \
      -d '{"questions":[{"id":"...","round":1,"question":"...","why":"..."}]}'
    ```
  - A stage opens on exactly four questions. A body that sends any other number of them is answered `400 invalid-round` with the size the server read, and nothing is stored.
  - For `task-creation` or `planning-complete`, inspect `delivery` and `/api/epics/<epicSlug>/tickets` and create/verify deliverables as needed.

- **`answers-sent`**:
  - Inspect `workspace.questions` for `<stage>`.
  - If Round 1 answers leave ambiguity that blocks drafting (and no Round 2 has been asked yet), publish the existing answered Round 1 items **together with** 2 Round-2 follow-up questions via `PUT /api/epics/<epicSlug>/questions/<stage>` (always preserve existing answered entries when replacing a stage's questions).
  - Otherwise, synthesise the stage's document (`docType` matching `<stage>`, or `delivery` for `delivery-planning`) from approved prior documents + the user's answers:
    - Start with `# <epicTitle>` and structured `##` section headings aligned with the stage objectives (never list Q1/Q2 interview headings verbatim, and never include `"Written from your N answers."`).
    - For `delivery-planning`, use `### M<n>: <milestone>` and `#### D<n>.<m>: <deliverable>` headings plus `- Acceptance criteria:` bullets.
    - Write the document using the current `revision` from `workspace.documents`:
      ```bash
      curl -sS -X PUT "http://127.0.0.1:4848/api/epics/<epicSlug>/docs/<docType>" \
        -H "content-type: application/json" \
        -d '{"markdown":"...","expectedRevision":"<revision>","status":"draft"}'
      ```
    - A document that is already `approved` cannot be written as a draft again. The write is answered `409 conflict` naming the document, because the person has already moved that stage on; write the stage you were sent work for instead.
    - If you had to interpret anything uncertain, raise a focused passage thread with `"author":"agent"` (`POST /api/epics/<epicSlug>/threads`).

- **`comment-raised`**:
  - Read open human comments in `workspace.threads` for the active document.
  - Apply requested changes to the document via `PUT /api/epics/<epicSlug>/docs/<docType>` (incrementing from current `revision`).
  - Reply in the thread as the agent (`"author": "agent"` so the reply never re-queues agent work):
    ```bash
    curl -sS -X POST "http://127.0.0.1:4848/api/epics/<epicSlug>/threads/<threadId>/replies" \
      -H "content-type: application/json" \
      -d '{"body":"...","author":"agent"}'
    ```

- **`agent-notified`**:
  - The human edited the document directly and pressed `Desynced · Notify agent`.
  - Read `workspace.documents` and `workspace.threads` to review their changes, respond or reconcile follow-up impacts if needed, and proceed to completion so the UI sync badge turns green (`Agent synced`).

### 4. Mark the agent request complete

```bash
curl -sS -X POST "http://127.0.0.1:4848/api/epics/<epicSlug>/agent-requests/complete" \
  -H "content-type: application/json" \
  -d '{"job":"<job>","stage":"<stage>"}'
```

- `{"agentRequests":[...]}` means the request you were given is done.
- `409 nothing-to-complete` means the epic is not waiting on that job at that stage: either you already completed it, or it was completed for you. Say so and go back to waiting; do not repeat the work.

### 5. Immediately loop back to wait

Go straight back to Step 1 (`GET /api/agent/wait`) so the UI stays live and responsive.
