# Software Factory v1

A living view of the work in progress: epics and their six planning documents, GitHub tickets,
comment threads between you and the agents, and the execution telemetry the factory writes.

Everything is read from files and from `gh`. The only writes go to the planning documents, the
threads and the stage marker, and each of those is a plain file under `artifacts/planning/PRDs/`
that you can commit and review like any other change.

## What is in here

```text
apps/bff/    local HTTP and SSE server that joins the five subdomains and serves the web app
apps/cli/    factory-plan, the CLI agents and operators use to reply to threads and record edits
apps/web/    the Living CAD interface
packages/    planning, issue-tracking, execution-telemetry, kanban-boards and inbox subdomains
artifacts/   the planning repository the factory reads (PRDs, threads, stage markers)
e2e/         Playwright end to end and screenshot suite
scripts/     boot, test data and teardown scripts
```

## Ways to run it

### The whole factory

```bash
pnpm --silent factory:full --live                                    # your PRDs, your GitHub, your own agent
pnpm --silent factory:full --agent=connected --data=sandbox --issues=json  # a sandbox your agent serves
pnpm --silent factory:full --agent=pi --data=sandbox --issues=json         # a sandbox pi answers, for testing
```

A run must name `--live` on its own, or all three of `--agent`, `--data` and `--issues`, so it never
falls back on a switch nobody chose.

| switch      | values            | what it changes                                                                                                                                   |
| ----------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--agent`   | `connected`, `pi` | `connected` starts no agent, because yours serves the stages through `pnpm --silent agent-connect`. `pi` starts a testing agent of the run's own. |
| `--data`    | `sandbox`, `real` | `sandbox` seeds a throwaway planning directory that git ignores. `real` reads and writes `--artifacts-dir`.                                       |
| `--issues`  | `json`, `github`  | `json` keeps tickets in one JSON file. `github` opens them in this repository through `gh`.                                                       |
| `--release` | a flag            | Serves the bundle the run compiles once. Without it the run serves the sources, and the page is the code on disk at each refresh.                 |

`--release` isn't one of the three switches. A run serves the sources unless it names `--release`, and
it prints one address either way: the Vite that compiles the sources, or the BFF that serves the
released bundle.

The page's own port is `5179` unless the run names `--web-port`, so a second run beside the first, or
a rehearsal of two runs at once, gives each page its own address.

### The agent

A run with `--agent=connected` starts no model. The director connects their own agent with the
plugin's skill, [`skills/connect-to-factory`](skills/connect-to-factory/SKILL.md), which has it run
one command:

```bash
pnpm --silent agent-connect
```

`--silent` is there because this command's output is the channel the agent reads, so it carries the
bridge's own lines and none of pnpm's.

The command waits until the agent is needed, and it doesn't print anything while it waits. Two things need
the agent: a stage that waits on it for questions or a draft, and a comment the director left on a
document that still waits for an answer. Either is printed as a prompt, plus the file the answer goes
in. The next run writes that answer into the epic and ends there, printing what waits after it only
when something does.

Which file the prompt prints is decided by the move, and the file is named for the shape it takes:

| The move                | The file             | The answer                                  |
| ----------------------- | -------------------- | ------------------------------------------- |
| an opening or follow-up | `.agent-answer.json` | `{"questions":[…]}`                         |
| a draft                 | `.agent-answer.md`   | the document itself, as markdown            |
| a comment round         | `.agent-answer.json` | `{"replies":[{"threadId":"…","body":"…"}]}` |

A question and a reply carry fields, so they are answered as JSON. A document carries none, so it is
answered as the markdown a person reads: the prose is the file, with its own line breaks, and nothing
about it is escaped. A draft answered as JSON is refused, and the sentence names the file the markdown
belongs in. Every request the person raised for a comment round is complete once its replies are
written.

While it waits, the bridge records that it looked, at most once every five seconds, in
`.factory/agent-presence.json`. The page reads that record and its agent pill says
`AGENT: last seen 23:14:07`, or `AGENT: not seen yet` until the bridge has looked once.

`software-factory-v1` is an Agent Plugin. Its portable skill is in `skills/`, and the slash-command
form of it is in `commands/`. The application installs this plugin, so the skill never sits in the
application's `.agents/` directory.

### Sandbox (recommended first run)

```bash
pnpm factory:sandbox:seed      # writes .test-sandbox in under a second
pnpm factory:sandbox:serve     # builds nothing, serves the sandbox on http://127.0.0.1:4848
pnpm factory:sandbox:teardown  # deletes the sandbox and fails if anything leaked
```

The sandbox is disposable and gitignored. It holds nine epics, open and detached threads, an
unread agent edit, a Mastra telemetry database with a 43 minute AI review anomaly, and a mock
GitHub snapshot.

### Live (your real planning artifacts)

```bash
pnpm factory:ui
```

That runs the BFF against `artifacts/planning/PRDs` and reads issues through `gh`, so you need to
be authenticated. Add `--read-only` to open the same view with every write refused:

```bash
pnpm exec tsx tools/software-factory-v1/apps/bff/src/shell/main.ts \
  --artifacts-dir tools/software-factory-v1/artifacts/planning/PRDs --read-only
```

Useful flags: `--artifacts-dir`, `--mastra-db`, `--port` (default `4848`), `--issue-tracker github|fixture`,
`--web-dist`, `--read-only`. The server binds `127.0.0.1` only.

### Local fixtures (no server at all)

```bash
pnpm nx serve @software-factory/web
```

The web app falls back to canonical fixtures held in `localStorage`. Set `VITE_FACTORY_MODE=bff`
when you build or serve it to talk to the BFF instead.

## The CLI

`factory-plan` writes planning state without touching raw files:

```bash
pnpm exec tsx tools/software-factory-v1/apps/cli/src/shell/main.ts epics status
pnpm exec tsx tools/software-factory-v1/apps/cli/src/shell/main.ts threads list --status open
pnpm exec tsx tools/software-factory-v1/apps/cli/src/shell/main.ts threads reply <threadId> --epic <slug> "message"
pnpm exec tsx tools/software-factory-v1/apps/cli/src/shell/main.ts edit record --epic <slug> --doc prd --kind applied "summary"
```

A reply written through the CLI appears in an open browser within a second, because the BFF watches
the planning directory and pushes `planning-changed` over `/api/events`.

## Verification

```bash
pnpm verify                    # lint, roles, build, types, tests, knip, markdown
pnpm factory:e2e               # Playwright journeys and screenshots at 1440×900 and 1280×800
pnpm factory:sandbox:teardown  # always leave the tree clean
```

`pnpm factory:e2e` builds the web app in BFF mode once. Then it runs 3 spec files side by side:

- `factory.e2e.spec.ts` checks every screen against a seeded sandbox on port `4849`. It writes
  screenshots to `e2e/screenshots/`.
- `planning-journeys.e2e.spec.ts` covers a new epic, comments and `factory-plan` on port `4852`.
- `local-mode.e2e.spec.ts` checks every screen on port `4851` when no factory server is running.

`pnpm factory:rehearse` drives every feature this page offers once against real runs (a run of the
released bundle, a run that serves the sources, a run with no planning directory, the seeded sandbox
and a run with `pi` answering), and writes a tally of one line per feature to `coverage.md` and
`coverage.json` in the report directory. It exits `0` only when every row passed, and it needs ports
4900–4905 and 5181 free:

```bash
PATH=<a directory holding a stand-in gh>:$PATH pnpm factory:rehearse \
  --copy <a checkout of this repo> \
  --recorder <the directory holding the stand-in gh> \
  --report-dir <where the tally goes>
```

- **`--copy` is the checkout it drives.** The rehearsal starts real runs, creates a real epic, walks
  it through the eight stages and edits one source file to prove a refresh shows it. Pointing that at
  the checkout you are working in would leave planning files and half-written drafts in it, so it runs
  against a copy and writes only under `<copy>/.local/rehearsal` and the report directory.
- **`--recorder` is a directory holding a `gh` that stands in for GitHub.** The rows that create
  milestones and tickets would otherwise raise real issues in a real repository, so that directory
  holds a script that records every call and answers from fixtures. Nothing in the rehearsal calls the
  GitHub API itself.
- **The recorder has to be first on `PATH`.** The factory resolves `gh` from `PATH`, so passing
  `--recorder` alone doesn't change anything; the rehearsal asks `command -v gh` which `gh` wins and refuses
  with one sentence when it resolves anywhere but the recorder directory. That refusal is the reason a
  stand-in is always `PATH` prefix rather than a flag.

Everything the run said, and the output of every command it ran, is left in `<report-dir>/run`.
`--only=<phase>[,<phase>]` drives one phase again (`live`, `missing`, `source`, `main`, `sandbox` or
`pi`), and a phase that wasn't driven is reported as a failing row rather than left out.

## What the factory can't tell you yet

- A suspended workflow only shows as running. Mastra records the suspension inside the `snapshot`
  column of `mastra_workflow_snapshot`, and the reader deliberately doesn't decode that column.
- Token counts per run are zero. The `mastra_ai_spans` table doesn't record them.
- Reviewer verdicts read "step completed, findings not recorded", because the review output isn't
  in the readable span columns.

## Taking this tool to its own repository

Nothing in `tools/software-factory-v1` imports from `@living-architecture/*`, and nothing outside
`tools/software-factory-v1` imports from `@software-factory/*`. To split it out:

1. Copy `tools/software-factory-v1` into a new repository root.
2. Copy the parts of the root workspace it relies on: `pnpm-workspace.yaml` entries, `nx.json`,
   `tsconfig.base.json`, and the eslint and prettier configuration.
3. Keep `.riviere/` inside the tool: it carries the role enforcement that this codebase is checked
   against.
4. Replace the `factory:*` root scripts with the same commands run from the new root.
