# dev-workflow-v3: the software factory

This is a Mastra app that turns a GitHub issue into a pull request that's ready for a person to review. `README.md` explains the commands. This file explains how the app works.

## Factory state

Every working copy of this repository has its own factory state in `<workingDirectory>/.factory/`:

- `mastra.db` is the LibSQL database. It contains the runs and their messages. It also contains the scores and the spans.
- `mastra-logs.jsonl` contains the log of Mastra with the stack trace of every failed step. Nothing of it is shown in the terminal.
- `logs/` contains the run log and the log of every failed command. It also contains `<agentId>-failed-request.json`, which is written when a model provider rejects a request.
- `worktrees/` contains the git worktrees where the agents work. They never work in the checkout of a person. The worktree of `address-feedback` has no branch because git refuses the same branch in 2 worktrees. The run pushes its commit to the branch of the pull request.
- `sandboxes/` contains the seatbelt profiles for the shells of the agents.
- `locks/` contains a lock file for each issue or pull request. It also contains a lock file for each branch that a command changes. The operating system releases a lock when the process ends for any reason.

## Workflows

`BuildWorkflow` in `packages/dev-workflow-v3/use-cases` builds these workflows:

| Workflow | Command that starts it |
| --- | --- |
| `start-implementation` | `pnpm factory start-implementation` |
| `review-cycle` | None. `start-implementation` and `address-pull-request-feedback` run it once per cycle. |
| `review-pull-request` | `pnpm factory review-pull-request` |
| `address-pull-request-feedback` | `pnpm factory address-feedback` |

The last 2 workflows reuse the steps of the review cycle.

The id of a run is `issue-<number>` or `pull-request-<number>`. A second attempt ends with `-2`. A review cycle adds `-review-<cycle>` to the id of the run it belongs to.

## The checks on GitHub

The step `wait-for-github-checks` waits for the checks of the newest commit. The loop over the review cycle only ends when they passed or when a person went on without them.

A failed check becomes feedback for the implementer, like a review comment. `PublishFailedChecks` lists the failed checks in one comment on the pull request. `CheckFailure` takes the part of the log that the implementer needs.

Some cycles only handle the checks. The reviewers and CodeRabbit don't review in such a cycle:

- the cycles after the third one
- every cycle of `address-pull-request-feedback`

`ReviewCycleLimit` contains both limits.

## Waiting for a person

A step that needs a person suspends the run with a `PersonRequest`. The person replies with a `PersonReply`. `PersonRequest.replies()` returns the replies that fit. A reply that doesn't fit never resumes the run.

A `PersonRequest` has one or more `AgentConversation` objects. Each conversation has these parts:

- what the person has to know, as Markdown
- the exact question or proposal
- what the person has to say so that the agent can continue
- every message since then

`ConversationGuide` contains the instructions for the agents. `AgentConversation` refuses a conversation that misses a part, so the agent has to write it again.

When the person replies with words, `AnswerPerson` gives them to the agent that raised the conversation. That agent can only read. It decides whether the words are a question or a decision. After a question the conversation stays open and the run suspends again. The step continues when every conversation is resolved.

If the review cycle suspends, its parent run suspends with the same request. `resume` on the parent resumes the review cycle.

`FollowRun` starts, resumes or restarts a run. When the run waits, it reads the reply of the person from the terminal. `ContinueRun` only continues the newest run for a number.

A `PersonRequest` contains the newest plan or responses and everything that the person said before. The next prompt for the agent contains both.

A change to the shape of a `PersonRequest` breaks the runs that already wait. `status` shows that this version of the factory can't continue them.

## When the process of a run is gone

The status of such a run stays `running` in the database, but nobody has its lock. `ContinueRun` then restarts the run from its snapshot. Mastra runs the step again that didn't finish. Every step that posts several comments has to check what it already posted, because it can run twice.

## What other programs read

The Software Factory page doesn't import these packages. It starts the commands with `--no-input` and reads the runs from the table `mastra_workflow_snapshot`. Change these things together with the page:

- the ids of the workflows and their steps
- the line on stdout that shows that a command was accepted
- the exit codes and the one line on stderr that explains a failure
- the lines that `models` prints, which have one model each
- the option `--conversation` of `resume`
- the options `--seen-run` and `--seen-version` of `resume`
- the lock files
- the fields of the snapshot in the table below

A program has to start the commands with `pnpm --silent factory`. Without `--silent` pnpm adds its own lines to stdout and stderr.

All checks of a command happen before the run starts or continues. If they pass, the first line on stdout is `The run issue-600 has started. The process 4711 works on it from 2026-10-18T10:00:00.000Z.` The first sentence can also be `The run issue-600 continues.` or `The run issue-600 continues after its process stopped.` The process and the time tell the line apart from the line of an earlier command. If a check fails, stdout stays empty.

The column `snapshot` is binary JSON. Read it with `json(snapshot)`.

| Path in the snapshot | Content |
| --- | --- |
| `status` | `running`, `suspended`, `success` or `failed`. If the process of a run was killed, its status stays `running`. |
| `context.input` | `issueNumber` or `pullRequestNumber`. It also contains the options that the command was started with. |
| `context.input.cyclesReview` in a `review-cycle` | `false` if the cycle only handles the checks on GitHub |
| `suspendedPaths` | The key is the id of the step that waits. |
| `context.<step>.suspendPayload` | What the run waits for. `kind` is `plan`, `responses`, `question` or `stopped`. `conversations` lists the conversations. `replies` lists the replies that fit. `version` changes when the request changes. |
| `context.<step>.resumePayload` | The newest reply of the person. A step that works on a reply has it together with the status `running`. |
| `context.<step>.output.conversations` | Every conversation that was resolved before that step ended |
| `context.<step>.output.findings` | The feedback of a finished review |
| `context.<step>.output.worktreePath` | The worktree of the run |
| `context.open-pull-request.output` | `pullRequestNumber` and `pullRequestUrl` as soon as the pull request is open |
| `context.wait-for-github-checks.output` in a `review-cycle` | `githubChecks` is `passed`, `left-out` or `null`. `failedChecks` contains a link to every failed check. |
| `result` | `pullRequestNumber` and `pullRequestUrl` of a run that finished |

The text can contain comments that strangers wrote on GitHub. Never render it as raw HTML.

### How to see that a run stopped

Only the newest attempt of a number can work. Its process is gone if its status is `running` and nobody has the lock `.factory/locks/<number>.lock`.

The lock file is an SQLite database. Open it read-only and read `sqlite_master`. A process works on the number if SQLite returns `SQLITE_BUSY` (error code 5). If the query works or the file doesn't exist, no process works on it. `isLockTaken` in `run-exclusively.ts` does this.

## Rules for the agents

There are 3 layers:

1. `AgentAction` in the domain model contains the rules for what an agent may do. `create-workspace.ts` checks every tool call before the tool runs.
2. The operating system keeps the shell of an agent inside its worktree. `create-sandbox.ts` uses seatbelt on macOS and bubblewrap on Linux. A computer without them only has the other 2 layers.
3. `RunAgent` compares the commit and the files of the worktree before and after an agent that may only read. The step fails if anything changed.

No agent can do these things:

- use `--no-verify`, `--force`, `--hard` or `git commit -n`
- give git its own configuration, such as `git -c`
- use the stash, because all worktrees share it
- run `git push`, `gh pr` or `gh api`, because the workflow does this work itself
- write to GitHub with another `gh` command
- pipe the output of a check into another command
- write `nx.json`, `tsconfig.base.json`, `eslint.config.mjs`, `vitest.config.*` or `vite.config.*`
- use a path outside its worktree
- read or write a `.env` file

Only the implementer can write files. All other agents can only run programs that read.

The reviewers of a pull request from a fork don't have a shell. The files with instructions in their worktree come from the default branch.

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

The server works without a password and it can start runs. It only listens on this computer. `refuse-other-sites.ts` refuses a request if its `Host` isn't this computer. It also refuses a request from another origin. A run that somebody starts in the Mastra UI doesn't take a lock.

Tracing works if a run adds spans to the database. Count them before and after a factory command:

```bash
sqlite3 .factory/mastra.db 'SELECT COUNT(*) FROM mastra_ai_spans'
```

Studio shows a trace tree for each run. Every span has a duration and a token usage.
