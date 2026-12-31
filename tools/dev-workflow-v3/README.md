# dev-workflow-v3

This is the software factory. It turns a GitHub issue into a pull request that's ready for a person to review. It never merges a pull request.

Run every command from the root of the repository with `pnpm factory <command>`.

## Before the first run

The factory reads the API key of the model provider from the `.env` file in the root of the repository. It also uses `git`, `gh` and `pnpm`. Sign in with `gh auth login` before the first run.

## Build an issue

```bash
pnpm factory start-implementation 600 --model <model> --observer-model <model> --thinking medium
```

The run has these steps:

1. It fetches the default branch and creates a branch in its own worktree.
2. The planner writes a plan. The run posts the plan on the issue.
3. You approve the plan or describe what has to change.
4. The implementer writes the code and commits the work.
5. The run pushes the branch and opens a pull request.
6. The reviewers review the pull request. CodeRabbit reviews the same commit.
7. The implementer proposes a response to every piece of feedback. You approve the responses or describe what has to change.
8. The implementer makes the approved changes. The run pushes them and replies to the feedback. Then it resolves the threads.
9. Steps 6 to 8 repeat until every reviewer approves. There are at most 3 review cycles.

| Option | Effect |
| --- | --- |
| `--model <model>` | The model that every agent uses. Required. |
| `--observer-model <model>` | The model that summarises the memory of the agents. Required. |
| `--thinking <level>` | `off`, `low`, `medium` or `high`. Required. |
| `--reviewers <names>` | A comma-separated list of the reviewers to run. The default is all of them. |
| `--no-approvals` | The run doesn't wait for your approval of the plan or the responses. A question from an agent still pauses the run. |
| `--no-input` | The command never waits for input in this terminal. The run waits until you use `resume`. |

These are the reviewers:

- `architecture-review`
- `code-review`
- `bug-scanner`
- `task-check`, which compares the pull request with the acceptance criteria of the linked issue

### Where a run can start

The run starts from the newest commit of the default branch on GitHub. It works in its own worktree. You can start it from any branch, even with uncommitted changes in your checkout.

The run doesn't contain your uncommitted changes. It doesn't contain commits that aren't on the default branch either. The command shows a notice when your checkout has any of them.

The run needs a new branch for its work. It stops with an explanation in these cases:

- The branch for the issue already exists with other commits.
- The branch for the issue exists and it's behind the default branch.
- The branch for the issue is checked out in another worktree.

## When a run waits for you

A run can wait for these things:

- a decision on the plan
- a decision on the responses to feedback
- an answer to the question of an agent
- a decision about an agent that stopped before its work was done

You can reply in the terminal. Type `approve` or describe what has to change. Press Enter to leave the run waiting. You also see a desktop notification on macOS.

The run can wait for as long as you need. These commands continue it later:

```bash
pnpm factory status
pnpm factory chat 600
pnpm factory resume 600 --approve
pnpm factory resume 600 --changes "Leave the adapter alone."
pnpm factory resume 600 --answer "Use the existing port."
pnpm factory resume 600
```

`status` lists the runs that wait. `chat` shows what the run waits for. Then you can reply in the terminal. `resume` without a reply only continues an agent that stopped.

Use the number of the issue for a run that builds an issue. Use the number of the pull request for a run that reviews a pull request or addresses the feedback on it.

After `--changes` the agent writes the whole plan or all the responses again. Then the run waits for your decision again.

A plan with an open question can't be approved before you answer the question. Some feedback needs your decision, such as a review comment from a person that the implementer disagrees with. The responses can't be approved before you decide what happens with that feedback.

Only one command at a time can work on the same number. A second command stops with an explanation.

## Work on any pull request

These commands don't need an earlier run:

```bash
pnpm factory list-review-threads 612
pnpm factory review-pull-request 612 --model <model> --observer-model <model> --thinking medium
pnpm factory address-feedback 612 --model <model> --observer-model <model> --thinking medium
```

- `list-review-threads` lists the unresolved threads. It doesn't change anything.
- `review-pull-request` runs the reviewers once. It posts the findings on the pull request. `task-check` only runs when an issue is linked.
- `address-feedback` proposes a response to all the open feedback. You approve the responses before anything is posted. `--no-approvals` skips the approval.

## Which feedback counts

- the findings of the reviewers
- the unresolved threads of CodeRabbit
- the unresolved threads of people
- the text of a review that requests changes

With `--no-approvals` the factory ignores what somebody outside the repository team wrote. You see that feedback when you approve the responses yourself.

The factory resolves a thread in two cases. Either the feedback was addressed or you approved the rejection. All other threads stay open. The command lists them at the end.

You approve a response once. If a thread already contains an approved response that starts with "Confirmed with user:", the implementer makes that change without a new approval. A later comment from a person in the same thread needs a new response.

If you approve a change to the scope, the run adds it to the body of the pull request under "Approved scope amendment".

## See what happened

```bash
pnpm factory runs
pnpm factory read-implementers-plan 600
pnpm mastra-ui
```

`runs` lists every run with its status. `read-implementers-plan` prints the plan of the newest run for an issue. `mastra-ui` starts the Mastra UI on `http://localhost:4111`.

A failed run can't be continued. Start again on the same issue. The new run is a new attempt with its own branch and worktree.

## What a command prints

The factory checks the options and the reply before the run works. After these checks the command prints `The run issue-600 has started.` or `The run issue-600 continues.` Then it prints a line for every step that ends.

| Exit code | Meaning |
| --- | --- |
| 0 | The command finished. |
| 1 | The run or the command failed. The reason is on stderr. |
| 3 | The run waits for you. |
