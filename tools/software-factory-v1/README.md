# Software Factory v1

The Software Factory is where maintainers plan their work. It's also where they track the work and let agents implement it. You control all of it from one page. [`docs/workflow/task-workflow.md`](../../docs/workflow/task-workflow.md) explains how to work with it from start to finish. This document explains how to run it.

## Run the factory on the real plans

```bash
pnpm factory:ui
```

It prints the address of the page. The page shows these things:

- the plans in `artifacts/planning/PRDs`
- the issues and pull requests on GitHub
- the runs that `pnpm factory` recorded

Sign in with `gh auth login` before the first run.

Then connect an agent, because the factory needs one for all the work that needs judgement. Start your own agent in this repository and tell it to connect to the factory. The next section describes what it does.

Everything you plan is written to plain files in `artifacts/planning/PRDs`. You can review these files in a pull request like any other change. The factory only changes GitHub when you do one of these things on the page:

- You approve the delivery plan, so the factory creates an issue for each deliverable.
- You put a plan on GitHub, so the factory pushes a branch with a pull request.
- You let the agents implement an issue, or you answer an agent that works on one.
- You mark an epic as shipped, so the factory closes its milestone.

## The agent

The factory does the simple work in code. The rest goes to the connected agent, one piece of work at a time. The agent uses the skill [`connect-to-factory`](skills/connect-to-factory/SKILL.md), which makes it run this command:

```bash
pnpm --silent agent-connect
```

The command waits until there's work. Then it prints a prompt with the rules for that work and the file that the answer goes in. The next run of the command passes the answer to the factory.

| Work | Answer file | The answer |
| --- | --- | --- |
| Questions for you | `.agent-answer.json` | `{"questions":[…]}` |
| A planning document | `.agent-answer.md` | the document as Markdown |
| A GitHub issue | `.agent-answer.md` | the issue as Markdown |
| Replies to your comments | `.agent-answer.json` | `{"replies":[…]}` |

The rules and guidelines for each kind of work are in `planning-stages/`. The factory puts them in the prompt.

The page shows when the agent last looked for work. It also tells you when work is waiting while no agent is connected.

`software-factory-v1` is an Agent Plugin. Its skills are in `skills/`, while the agents for the architecture stage are in `agents/`.

## Try the factory without touching anything real

```bash
pnpm factory:sandbox:serve     # http://127.0.0.1:4848
pnpm factory:sandbox:teardown  # deletes the sandbox and fails if anything is left behind
```

The sandbox has its own epics and its own issues. A practice agent writes the documents. You can also implement an issue there.

The practice agents don't use a model. Their questions are the same for every epic. Your answers become the text of the document.

To try your own agent on the sandbox, choose each part of the run yourself:

```bash
pnpm --silent factory:full --agent=connected --data=sandbox --issues=json
```

| Option | Values | Effect |
| --- | --- | --- |
| `--agent` | `connected`, `pi` | `connected` waits for your own agent. `pi` starts a cheap agent for testing. |
| `--data` | `sandbox`, `real` | `sandbox` creates plans that Git ignores. `real` uses the plans in `--artifacts-dir`. |
| `--issues` | `json`, `github` | `json` keeps the issues in a file. `github` creates them in this repository. |
| `--live` | | The same as `pnpm factory:ui`. It replaces the 3 options above. |
| `--release` | | Builds the page once instead of compiling it on each refresh. |
| `--port`, `--web-port` | a number | The port of the server and the port of the page. The defaults are `4848` and `5179`. |

There are 2 more ways to open the page:

- Without a server: `VITE_FACTORY_MODE=demo pnpm nx serve @software-factory/web`. The browser keeps the practice data itself.
- Without any writes: start the server with `--read-only`.

```bash
pnpm exec tsx tools/software-factory-v1/apps/bff/src/shell/main.ts --read-only
```

The server only accepts connections from this computer. These are all its options:

| Option | Effect |
| --- | --- |
| `--artifacts-dir` | The folder with the plans |
| `--mastra-db` | The database that `pnpm factory` records its runs in |
| `--issue-tracker` | `github`, or `fixture` for issues from a file |
| `--issues-file` | The file with the issues for `fixture` |
| `--factory-script` | The script that implements an issue |
| `--agent` | `connected` or `pi` |
| `--port` | The port, `4848` by default |
| `--web-dist` | The folder with the built page |
| `--read-only` | Refuses every write |

## Change a plan from the command line

`factory-plan` reads the plans and replies to comments without a page:

```bash
pnpm exec tsx tools/software-factory-v1/apps/cli/src/shell/main.ts epics status
pnpm exec tsx tools/software-factory-v1/apps/cli/src/shell/main.ts threads list --status open
pnpm exec tsx tools/software-factory-v1/apps/cli/src/shell/main.ts threads reply <threadId> --epic <slug> "message"
pnpm exec tsx tools/software-factory-v1/apps/cli/src/shell/main.ts edit record --epic <slug> --doc prd --kind applied "summary"
```

An open page shows the change within a second.

## Where each old command went

The factory replaces `dev-workflow-v2`, which is deleted.

| Old command | Now |
| --- | --- |
| `start-planning` | "New Epic" on the page |
| `continue-planning` | The page of the epic |
| `planning-status` | The planning board and the page of the epic |
| `choose-next-task` | The page In Progress, which marks the issue to start next |
| `start-implementation` | "Implement this ticket" on the page of the issue, or `pnpm factory start-implementation` |
| `review-pull-request` | The agents review every change themselves. For one more review, run `pnpm factory review-pull-request` |
| `address-pull-request-feedback` | "Let the agents fix my review comments" on the page of the issue, or `pnpm factory address-feedback` |
| `list-review-threads` | `pnpm factory list-review-threads` |
| `optimize-factory` | The skill [`optimize-factory`](skills/optimize-factory/SKILL.md) |
| `archive-prd.sh` | "Mark this epic as shipped" on the page of the epic |
| `create-task.sh` | The last planning stage, which creates an issue for each deliverable |

## What is in here

```text
apps/bff/         the server for the page
apps/web/         the page
apps/cli/         factory-plan
packages/         the subdomains: planning, issue-tracking, execution-telemetry, kanban-boards, inbox
planning-stages/  the rules and guidelines for the agent, for each kind of work
skills/           the skills of the plugin
agents/           the agents that design components in the architecture stage
artifacts/        the real plans
e2e/              the browser tests
scripts/          the scripts behind the pnpm commands, with their tests
```

## Check a change

```bash
pnpm verify                    # everything except the browser tests
pnpm factory:scripts:test      # the tests of scripts/
pnpm factory:e2e               # the browser tests
pnpm factory:sandbox:teardown  # always leave the tree clean
```

`pnpm factory:e2e` builds the page once. Then it runs these files side by side, each on its own port. They write their screenshots to `e2e/screenshots/`.

| File | What it tests | Port |
| --- | --- | --- |
| `factory.e2e.spec.ts` | every screen in both supported sizes | 4849 |
| `local-mode.e2e.spec.ts` | every screen without a server | 4851 |
| `planning-journeys.e2e.spec.ts` | a new epic with its comments | 4852 |
| `comment-margin.e2e.spec.ts` | the comments next to a document | 4853 |
| `epic-workspace.e2e.spec.ts` | the page of an epic | 4854 |
| `github-issues.e2e.spec.ts` | the issues for the deliverables of an epic | 4855 |
| `build-ticket.e2e.spec.ts` | an issue from "Implement this ticket" to its pull request | 4856 |
| `plan-on-github.e2e.spec.ts` | a plan that goes to GitHub | 4857 |

### The rehearsal

`pnpm factory:rehearse` tries every feature of the page once on real runs of the factory. It writes one line for each feature to `coverage.md` and `coverage.json` in the report folder. It only exits with `0` when every feature worked. The ports 4900 to 4905 and 5181 have to be free.

```bash
PATH=<a folder with a stand-in gh>:$PATH pnpm factory:rehearse \
  --copy <a checkout of this repository> \
  --recorder <the folder with the stand-in gh> \
  --report-dir <where the results go>
```

- `--copy` is the checkout it works in. The rehearsal creates an epic there. It changes a source file too, so never point it at the checkout you work in.
- `--recorder` is a folder with a script called `gh` that plays the part of GitHub. The rehearsal stops when `PATH` finds another `gh` first, because that one would create real issues.
- `--only=<phase>` tries one part again.

These are the parts:

- `live`
- `missing`
- `source`
- `main`
- `sandbox`
- `pi`

## Move the factory to a new repository

Nothing in here imports from `@living-architecture/*`. Nothing outside this folder imports from `@software-factory/*`. To move it:

1. Copy `tools/software-factory-v1` to the root of a new repository.
2. Copy `nx.json` and `tsconfig.base.json`.
3. Copy the configuration of ESLint and Prettier.
4. Copy the entries of the tool in `pnpm-workspace.yaml`.
5. Keep `.riviere/` in the tool, because the role check uses it.
6. Copy the `factory:*` scripts and `agent-connect` from the root `package.json`.
7. Point `--factory-script` at the script that implements an issue, because that's still in `tools/dev-workflow-v3`.
