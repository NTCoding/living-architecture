# dev-workflow-v3

This is the software factory. It turns a GitHub issue into a pull request that's ready for a person to review. It never merges a pull request.

Run every command from the root of the repository with `pnpm factory <command>`.

## Before the first run

The factory reads the API key of the model provider from the `.env` file in the root of the repository. It also uses `git`, `gh` and `pnpm`. Sign in with `gh auth login` before the first run.

On Linux you should also install bubblewrap (`bwrap`). The factory uses it to keep the agents inside their worktree. macOS already has what the factory needs.

## Implement an issue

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
7. The run waits for the checks on GitHub. A failed check is feedback too.
8. The implementer proposes a response to every piece of feedback. You approve the responses or describe what has to change.
9. The implementer makes the approved changes. The run pushes them and replies to the feedback. Then it resolves the threads.
10. Steps 6 to 9 repeat until every reviewer approves and every check on GitHub passes. There are at most 3 review cycles.

| Option | Effect |
| --- | --- |
| `--model <model>` | The model that every agent uses. Required. |
| `--observer-model <model>` | The model that summarises the memory of the agents. Required. |
| `--thinking <level>` | `off`, `low`, `medium` or `high`. Required. |
| `--reviewers <names>` | A comma-separated list of the reviewers to run. The default is all of them. |
| `--no-plan-approval` | The implementer starts the code without your approval of the plan. |
| `--no-fix-approval` | The implementer fixes what a review finds without your approval. |
| `--no-input` | The command never waits for input in this terminal. The run waits until you use `resume`. |

An agent that has a question still pauses the run when you use both approval options.

`pnpm factory models` lists the models that the factory has a key for.

These are the reviewers:

- `architecture-review`
- `code-review`
- `bug-scanner`
- `task-check`, which compares the pull request with the acceptance criteria of the linked issue

If a reviewer doesn't finish its review, the run still posts the findings of the other reviewers. The pull request isn't approved in that review cycle. The report at the end explains why the reviewer didn't finish.

### Where a run can start

The run starts from the newest commit of the default branch on GitHub. It works in its own worktree. You can start it from any branch, even with uncommitted changes in your checkout.

The run doesn't contain your uncommitted changes. It doesn't contain commits that aren't on the default branch either. The command shows a notice when your checkout has any of them.

The run needs a new branch for its work. It stops with an explanation in these cases:

- The branch for the issue already exists with other commits.
- The branch for the issue exists and it's behind the default branch.
- The branch for the issue is checked out in another worktree.

### How long a run waits for CodeRabbit

The run looks for the review of CodeRabbit for 30 minutes. It requests a review in a comment if nothing happens in the first 10 minutes.

CodeRabbit sometimes skips a pull request because of its rate limit or the size of the change. That counts as an approval. The report at the end tells you that CodeRabbit didn't review the last commit.

The run waits for you if CodeRabbit is still silent after 30 minutes. `resume` without a reply waits for another 30 minutes. `resume --skip` continues without the review.

### What a run does with the checks on GitHub

The run waits until every check of the newest commit has finished. This takes an hour at most.

If a check fails, the run lists it in a comment on the pull request. The implementer gets the end of its log and fixes the cause. Then the run waits for the checks of the new commit.

If the implementer didn't change anything, the run starts the failed checks again once. The cause can be a service that was down for a moment.

After the last review cycle the implementer gets up to 3 more cycles for the checks alone. Nobody reviews the change again in these cycles.

The run waits for you in these cases:

- A check still fails after the implementer worked on it.
- A check is still running after an hour.
- GitHub didn't start any check in the first 5 minutes.
- The pull request has conflicts with the default branch. GitHub doesn't run its checks then.

You can fix the cause yourself. Commit it on the branch on GitHub or in the worktree of the run. `resume` without a reply takes your commits and looks at the checks again. `resume --skip` continues without the checks. The report at the end then shows that not all checks passed.

## When a run waits for you

A run can wait for these things:

- a decision on the plan
- a decision on the responses to feedback
- an answer to an agent that raised a problem, an idea or an improvement
- a decision about an agent that stopped before its work was done
- a decision about CodeRabbit when it's silent
- a decision about the checks on GitHub when the implementer can't fix them

Each of these is a conversation. The agent explains what you have to know. Then it tells you exactly what it needs from you. An agent can start more than one conversation at the same time.

You can send the agent a question before you decide. It can read the code to find the answer, but it can't change anything. The conversation stays open until you tell the agent what to do. The work only continues when every conversation is resolved.

You can reply in the terminal. Type your question, your answer or `approve`. Press Enter to leave the run waiting. You also see a desktop notification on macOS.

The run can wait for as long as you need. These commands continue it later:

```bash
pnpm factory status
pnpm factory chat 600
pnpm factory resume 600 --approve
pnpm factory resume 600 --answer "Leave the adapter alone."
pnpm factory resume 600 --answer "How big are these files?" --conversation 2
pnpm factory resume 600 --skip
pnpm factory resume 600
```

`status` lists the runs that wait. `chat` shows the open conversations. Then you can reply in the terminal. `resume` without a reply only continues a run that stopped or a run whose process is gone.

Use the number of the issue for a run that implements an issue. Use the number of the pull request for a run that reviews a pull request or addresses the feedback on it.

If you want a change to the plan, the planner writes the whole plan again. The implementer does the same with its responses. Then the run waits for your decision again. The agent also sees everything that you told it earlier.

Some feedback needs your decision, such as a review comment from a person that the implementer disagrees with. The responses can't be approved before you decide what happens with that feedback.

### Which run a command continues

`chat` and `resume` always use the newest run for the number. An older run can't be continued.

A script can make sure that it replies to what it read:

```bash
pnpm factory resume 600 --approve --seen-run issue-600-2 --seen-version 1a2b3c4d
```

The command refuses the reply if `issue-600-2` isn't the newest run or if the run waits for something newer.

Only one command at a time can work on the same number. Only one command at a time can change a branch too. This also applies to a command for the issue and a command for its pull request. The second command stops with an explanation.

### When the process of a run is gone

A computer can restart while a run works. `runs` then shows the run as `stopped`. `status` shows the command that continues it:

```bash
pnpm factory resume 600
```

The run continues with the step that didn't finish. It doesn't repeat the steps before it. An agent that was working starts its task again in the same worktree. It learns that there can be earlier work in it.

A failed run can't be continued. Start again on the same issue. The new run is a new attempt with its own branch and worktree.

## Work on any pull request

These commands don't need an earlier run:

```bash
pnpm factory list-review-threads 612
pnpm factory review-pull-request 612 --model <model> --observer-model <model> --thinking medium
pnpm factory address-feedback 612 --model <model> --observer-model <model> --thinking medium
```

- `list-review-threads` lists the unresolved threads. It doesn't change anything.
- `review-pull-request` runs the reviewers once. It posts the findings on the pull request. `task-check` only runs when an issue is linked.
- `address-feedback` proposes a response to all the open feedback. You approve the responses before anything is posted. `--no-fix-approval` skips the approval. Then it waits for the checks on GitHub. The implementer fixes the ones that fail.

`address-feedback` works in its own worktree at the newest commit of the branch on GitHub. You can have the same branch checked out. The command shows a notice if your checkout has changes that aren't on GitHub. It never forces a push. If somebody pushed to the branch in the meantime, the run fails with an explanation.

### Pull requests from a fork

`review-pull-request` also works for a pull request from a fork. The agents follow the instructions on the default branch rather than the ones in the fork. The reviewers can read the files, but they can't run commands.

`address-feedback` refuses a pull request from a fork because the factory can only push to the branches of this repository.

## Which feedback counts

- the findings of the reviewers
- the unresolved threads of CodeRabbit
- the checks that failed on GitHub
- the unresolved threads of people
- the text of a review that requests changes

With `--no-fix-approval` the factory ignores everything that somebody outside the repository team wrote. This includes their replies in the thread of somebody else. You see that feedback when you approve the responses yourself.

The factory resolves a thread in two cases. Either the feedback was addressed or you approved the rejection. All other threads stay open. The command lists them at the end.

The factory only replies that it addressed the feedback after GitHub has the commit.

You approve a response once. If a thread already contains an approved response that starts with "Confirmed with user:", the implementer makes that change without a new approval. A later comment from a person in the same thread needs a new response.

If you approve a change to the scope, the run adds it to the body of the pull request under "Approved scope amendment".

## See what happened

```bash
pnpm factory runs
pnpm factory read-implementers-plan 600
pnpm mastra-ui
```

`runs` lists every run with its status. `read-implementers-plan` prints the plan of the newest run for an issue. `mastra-ui` starts the Mastra UI on `http://localhost:4111`. Only a browser on the same computer can open it.

## What a command prints

The factory checks the options and the reply before the run works. After these checks the command prints one of these lines:

```text
The run issue-600 has started. The process 4711 works on it from 2026-10-18T10:00:00.000Z.
The run issue-600 continues. The process 4711 works on it from 2026-10-18T10:00:00.000Z.
The run issue-600 continues after its process stopped. The process 4711 works on it from 2026-10-18T10:00:00.000Z.
```

Then it prints a line for every step that ends.

| Exit code | Meaning |
| --- | --- |
| 0 | The command finished. |
| 1 | The run or the command failed. The reason is on stderr. |
| 3 | The run waits for you. |
