# connect-to-factory

Read `${CLAUDE_PLUGIN_ROOT}/skills/connect-to-factory/SKILL.md` completely and follow it.

## Step 1: Connect

Run this command from the worktree, and run it again after each answer:

```bash
pnpm --silent agent-connect
```

`--silent` keeps pnpm's own chatter out of the output you read: it prints nothing while nothing
waits. When work waits it prints that work's prompt, plus the path of the file the answer goes in.

Two kinds of work arrive this way, and both arrive the same way:

- A stage the factory needs written: questions to ask, follow-ups to ask, or a document to draft.
- A comment the director left on a document: the prompt prints each comment that is still open, with
  the passage it quotes and every message in it.

## Step 2: Answer into the printed file

Write your answer to the file the command printed. The prompt names the JSON the answer takes, so
read every line of it before you write. A comment is answered with a reply for each thread that waits
on you:

```json
{
  "replies": [
    {
      "threadId": "th-wrong",
      "body": "You're right: it is the agent that waits. The sentence now names the agent."
    }
  ]
}
```

The next run of `pnpm --silent agent-connect` hands that answer in, and that run ends as soon as it
has: the work hands back to the person, so it prints the next prompt when other work waits, and says
nothing when none does.

## Step 3: Say nothing to the console

Print nothing, and leave the surrounding conversation alone. Do not explain the run. Do not report
what you wrote. The director watches the page.
