# connect-to-factory

Read `${CLAUDE_PLUGIN_ROOT}/skills/connect-to-factory/SKILL.md` completely and follow it.

## Step 1: Connect

Run this command from the worktree, and run it again after each answer:

```bash
pnpm --silent agent-connect
```

`--silent` keeps pnpm's own chatter out of the output you read: it prints nothing while no stage
waits. When a stage waits it prints that stage's prompt, plus the path of the file the answer goes
in.

## Step 2: Answer into the printed file

Write your answer to the file the command printed. The prompt names the JSON the answer takes, so
read every line of it before you write. The next run of `pnpm --silent agent-connect` hands that
answer in, and that run ends as soon as it has: the stage hands back to the person, so it prints the
next stage's prompt when another stage waits, and says nothing when none does.

## Step 3: Say nothing to the console

Print nothing, and leave the surrounding conversation alone. Do not explain the run. Do not report
what you wrote. The director watches the page.
