# dev-workflow-v3: the software factory

This is a Mastra app that turns a GitHub issue into a pull request that's ready for a person to review. `README.md` explains the commands. This file explains how the app works.

## Factory state

Every working copy of this repository has its own factory state in `<workingDirectory>/.factory/`:

- `mastra.db` is the LibSQL database. It contains the runs and their messages. It also contains the scores and the spans.
- `mastra-logs.jsonl` contains the log of Mastra with the stack trace of every failed step. Nothing of it is shown in the terminal.
- `logs/` contains the run log and the log of every failed command. It also contains `<agentId>-failed-request.json`, which is written when a model provider rejects a request.
- `worktrees/` contains the git worktrees where the agents work.
- `locks/` contains one lock file for each issue or pull request. Only one command at a time can work on the same number. The operating system releases the lock when the command ends.

## Workflows

`BuildWorkflow` in `packages/dev-workflow-v3/use-cases` builds these workflows:

| Workflow | Command that starts it |
| --- | --- |
| `start-implementation` | `pnpm factory start-implementation` |
| `review-cycle` | None. `start-implementation` runs it once per review cycle. |
| `review-pull-request` | `pnpm factory review-pull-request` |
| `address-pull-request-feedback` | `pnpm factory address-feedback` |

The last 2 workflows reuse the steps of the review cycle.

The id of a run is `issue-<number>` or `pull-request-<number>`. A second attempt ends with `-2`. A review cycle adds `-review-<cycle>` to the id of the run it belongs to.

## Waiting for a person

A step that needs a person suspends the run with a `PersonRequest`. The person replies with a `PersonReply`. `PersonRequest.replies()` returns the replies that fit. A reply that doesn't fit never resumes the run.

If the review cycle suspends, its parent run suspends with the same request. `resume` on the parent resumes the review cycle.

`FollowRun` starts or resumes a run. When the run waits, it reads the reply of the person from the terminal. `ContinueRun` finds the newest run that waits for a number.

A change to the shape of a `PersonRequest` breaks the runs that already wait. `status` shows that this version of the factory can't continue them.

## What other programs read

The Software Factory page doesn't import these packages. It starts the commands with `--no-input` and reads the runs from the table `mastra_workflow_snapshot`. Change these things together with the page:

- the ids of the workflows and their steps
- the line on stdout that shows that a command was accepted
- the exit codes and the one line on stderr that explains a failure
- the fields of the snapshot in the table below

A program has to start the commands with `pnpm --silent factory`. Without `--silent` pnpm adds its own lines to stdout and stderr.

All checks of a command happen before the run starts or continues. If they pass, the first line on stdout is `The run issue-600 has started.` or `The run issue-600 continues.` If a check fails, stdout stays empty.

The column `snapshot` is binary JSON. Read it with `json(snapshot)`.

| Path in the snapshot | Content |
| --- | --- |
| `status` | `running`, `suspended`, `success` or `failed`. If the process of a run was killed, its status stays `running`. |
| `context.input` | `issueNumber` or `pullRequestNumber`. It also contains the options that the command was started with. |
| `suspendedPaths` | The key is the id of the step that waits. |
| `context.<step>.suspendPayload` | What the run waits for. `kind` is `plan`, `responses`, `question` or `stopped`. `text` is Markdown. `replies` lists the replies that fit. |
| `context.open-pull-request.output` | `pullRequestNumber` and `pullRequestUrl` as soon as the pull request is open |
| `result` | `pullRequestNumber` and `pullRequestUrl` of a run that finished |

The text can contain comments that strangers wrote on GitHub. Never render it as raw HTML.

## Rules for the agents

`AgentAction` in the domain model contains the rules for what an agent may do. `create-workspace.ts` checks every tool call before the tool runs. An agent can't do these things:

- use `--no-verify`, `--force` or `--hard`
- run `git push`, `gh pr` or `gh api`, because the workflow does this work itself
- pipe the output of a check into another command
- write `nx.json`, `tsconfig.base.json`, `eslint.config.mjs`, `vitest.config.*` or `vite.config.*`

The planner and the reviewers can't write files at all.

`RequiredReading` lists the documents that an agent reads before it starts.

## Mastra wiring

`src/shell/build-factory.ts` connects the use cases to Mastra, git and GitHub. `src/infra/external-clients/mastra/` contains the Mastra parts:

- **Storage and memory** (`create-mastra.ts`): one `LibSQLStore` on `.factory/mastra.db`. The `Memory` instance and the `Mastra` instance share it.
- **Observability** (`createObservability()` in `create-mastra.ts`): the service is called `dev-workflow-v3`. A `MastraStorageExporter` writes the spans to the `mastra_ai_spans` table in the same database. There aren't any external exporters.
- **Agents** (`create-agent.ts`): one registered `Agent` for each factory agent. `ListFactoryAgents` returns all of them. Studio only shows registered agents. Model calls only join the trace of the workflow when the agent is registered. The settings of a request are in a Mastra request context.
- **Generation** (`generate-with-agent.ts`): every model call uses this function. It passes the thinking level as the neutral `modelSettings.reasoning` setting. If a provider rejects a request, the function writes the request to `.factory/logs/<agentId>-failed-request.json` and rethrows the error.
- **Prompt handling**: Mastra memory trims the history and sanitises the messages. Don't add custom prompt processors. Observational memory needs the model from `--observer-model`.
- **Threads** (`run-agent.ts`): the thread of an agent is `issue-<number>-<agentId>` or `pull-request-<number>-<agentId>`. The complete transcript is in `mastra_messages`.

## Observability tips

This command starts a server with the same Mastra instance:

```bash
pnpm mastra-ui
```

Open `http://localhost:4111` for the Mastra UI (Studio).

Tracing works if a run adds spans to the database. Count them before and after a factory command:

```bash
sqlite3 .factory/mastra.db 'SELECT COUNT(*) FROM mastra_ai_spans'
```

Studio shows a trace tree for each run. Every span has a duration and a token usage.
