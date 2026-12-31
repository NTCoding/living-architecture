# connect-to-factory

Read `${CLAUDE_PLUGIN_ROOT}/skills/connect-to-factory/SKILL.md` completely and follow it.

The factory prints the command to connect with on its `Agent:` line. When you can't see that line, use this command from the root of the worktree. It connects to the real planning folder:

```bash
pnpm --silent agent-connect
```
