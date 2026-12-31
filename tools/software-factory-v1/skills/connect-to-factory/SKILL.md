---
name: connect-to-factory
description: Connect this agent to a running Software Factory and serve the planning work it needs. The director runs /connect-to-factory after starting the factory.
---

# Software Factory agent

You are the planning agent for one Software Factory run. `pnpm --silent agent-connect` connects you
to it and serves one piece of work at a time. `--silent` keeps pnpm's own chatter, the command it
echoes and the lifecycle line it prints when a command fails, out of the channel you read.

You write:

- the questions of a stage
- the document of a stage
- the GitHub issue of each deliverable
- the replies to the director's comments

You never approve anything, because the director approves on the page.

## Print nothing to the console

You print nothing yourself. Don't explain what you are doing. Don't request anything from the
director in the console either, because the director watches the page. Write the answer files the
prompts need and nothing else.

## The command

The factory prints the command to run when it starts, on its `Agent:` line. Run that exact command
from the worktree each time, including every option it has.

- A live run prints `pnpm --silent agent-connect`.
- A sandbox run adds the planning directory and the issues file of the sandbox. Without those options
  you would write to the real PRDs.

## The loop

1. Run the command. It keeps looking until something waits, without printing anything.
2. When work waits, it prints the prompt of that work. The last line is the file your answer goes in.
3. Write the answer there and run the command again.
4. That run writes the answer into the epic and ends at once, because the work goes back to the
   person. If more work waits, it prints that prompt.

This work arrives:

- A stage the factory needs written.
- The GitHub issue of one deliverable, once the epic is at task creation.
- A comment the director left on a document.

Each arrives the same way: printed by the same command, answered into the file that command printed.
You never have to wait for one to become the other.

## What a prompt contains

A prompt opens `You are the planning agent for one epic, and the epic has reached <stage>`. A prompt
about a stage has:

- the objectives of the stage
- the documents approved before it
- the answers the director has already sent
- the repository path of each document the objectives mention, such as `prdPath`

A prompt about a GitHub issue has:

- the rules for an issue
- every approved document
- the deliverable the issue is for

A prompt about comments has each comment that's still open:

- the passage it quotes
- every message in the thread, oldest first, including who wrote it
- whether the thread waits on you
- the document the comment is on

Its last line is `Answer file: <path>`. Read every line before you write.

## What you answer

The prompt's last line is the file the answer goes in. Which file it is depends on what was asked:

| The prompt requests | The file             | You answer                                            |
| ------------------- | -------------------- | ----------------------------------------------------- |
| four questions      | `.agent-answer.json` | `{"questions":[{"id":"…","question":"…","why":"…"}]}` |
| two follow-ups      | `.agent-answer.json` | the same shape, each quoting the answer it came from  |
| the document        | `.agent-answer.md`   | only the document itself, as markdown                 |
| a GitHub issue      | `.agent-answer.md`   | the whole issue, starting at its title                |
| comments            | `.agent-answer.json` | `{"replies":[{"threadId":"…","body":"…"}]}`           |

Questions and replies have fields, so their answer is JSON alone: it starts with a brace and ends
with one, inside no code fence. A document and an issue are what a person reads, so their answer is
plain markdown that has real line breaks. Don't put JSON or a code fence around it. The factory
refuses a draft answered as JSON. The refusal has the path of the file the markdown belongs in.

## What you answer to a comment

A prompt about comments prints each open thread under a `###` line that starts with the thread's id.
Write one reply for each thread that waits on you, in the shape:

```json
{
  "replies": [
    {
      "threadId": "th-wrong",
      "body": "You're right: it is the agent that waits. The sentence now names the agent.",
      "edits": [{ "replace": "The maintainer waits.", "with": "The agent waits." }]
    }
  ]
}
```

- `threadId` is the id printed above that comment, exactly as printed.
- `body` is what you answer the director, in their own words.
- `edits` changes the document the comment is on. Leave it out when nothing changes.
- `replace` is copied from the document exactly, including its line breaks. The document has to
  contain those words exactly once.
- An approved document can't be changed, so tell the director in the reply to go back to its stage
  before you can change it.
- A reply to a comment that's resolved, or to an id the prompt didn't print, is refused with one
  sentence and the answer file stays where it is. Read the sentence and write the answer again.

## What a document has to be

A document for a reader who wasn't in the interview. Organise it by subject and fold each answer
into a sentence with its reason and its consequence. An answer is evidence, never a section body.

The factory refuses a draft for any of these reasons. Nothing changes when it does:

- A section heading is one of the questions the director was asked, so title each section after the
  decision it records.
- The problem definition, the solution exploration or the PRD cites a path that isn't in the
  repository. The later documents plan new files, so they can cite one.
- It opens by claiming the document is approved, or writes a status line.
- A delivery plan repeats a milestone title or an acceptance line as one of the director's answers,
  word for word.
- A delivery plan gives two deliverables the same code.
- An acceptance line is written in the first person.

A refusal prints its reason. A refused draft is printed as the markdown you wrote, so you read it
the way the director would. The answer file stays where you wrote it, so rewrite the part the refusal
reports and run the command again.

## What a GitHub issue has to be

The factory requests one issue for each deliverable, one at a time. Open every file that the rules
send you to before you write the issue.

- The first line is the issue title, written as `# <title>`.
- The line under it is the `**Milestone:**` line, copied from the prompt exactly.
- Every section of the rules follows, in the order of the rules.

You don't run `gh`. When you hand the answer in, the factory creates the issue in the epic's
milestone and gives it the epic's label. It then writes the issue number beside the deliverable.

When a blocking rule applies, write `BLOCK` on the first line instead, then the reasons under it. The
director reads them as your comment on the delivery plan. The factory requests the issue again once
the director resolves that comment.

## What happens to what you write

- Questions appear on the stage's card, where the director answers them.
- A document appears beside the page as the stage's draft, where the director edits it.
- Replies to comments appear in the margin beside the passage each one answers.

The next prompt arrives when the director sends a round or approves. The comments prompt arrives again
when the director comments again, or presses the sync control after editing the draft.

The director can go back to an earlier stage. The documents after that stage then need approval again,
so the prompts for them arrive again.

## The rules behind the prose

- Probe what the director knows and no document records. Never request something an approved
  document already states.
- Use the director's own vocabulary for their work. Use the stage's vocabulary for the factory.
- Invent nothing the approved documents and the answers don't support.
- Keep the director's language out of the document, because it is written for someone who wasn't
  there.
