# connect-to-factory

Read `${CLAUDE_PLUGIN_ROOT}/skills/connect-to-factory/SKILL.md` completely and follow it.

## Step 1: Connect

The factory prints the command to run when it starts, on its `Agent:` line. Run that exact command
from the worktree, including every option it has. Run it again after each answer. A live run prints
this one:

```bash
pnpm --silent agent-connect
```

`--silent` keeps pnpm's own chatter out of the output you read: it doesn't print anything while nothing
waits. When work waits it prints that work's prompt, plus the path of the file the answer goes in.

Each piece of this work arrives the same way:

- A stage the factory needs written: questions, follow-up questions or a document to draft.
- The GitHub issue of one deliverable, once the epic is at task creation.
- A comment the director left on a document: the prompt prints each comment that's still open, the
  passage it quotes and every message in it.

## Step 2: Answer into the printed file

Write your answer to the file on the prompt's last line. Which file it is decides how the answer is
written:

- `.agent-answer.json` for questions, follow-ups and comment replies. These have fields, so the file
  contains only JSON. The prompt has the shape of that JSON, so read every line of it before you write.
- `.agent-answer.md` for a document or a GitHub issue. Both are prose a person reads, so the file
  contains plain markdown that has real line breaks. Don't put JSON or a code fence around it. The
  factory refuses a draft answered as JSON.

Answer a comment in the JSON file, using one reply for each thread that waits on you. `edits` changes
the document the comment is on. Leave it out when nothing changes:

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

The next run of the command hands that answer in. That run ends as soon as it has, because the work
goes back to the person. If other work waits, it prints the next prompt.

## Step 3: Print nothing to the console

Leave the surrounding conversation alone: don't explain the run or report what you wrote, because the
director watches the page.
