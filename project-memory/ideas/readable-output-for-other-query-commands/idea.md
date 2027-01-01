# Readable output for the other query commands

**Status:** Captured

**Need level:** Probably needed

**Source:** The epic "Readable query output", during its problem definition

**Reason deferred:** The maintainer prefers to see the format on 2 commands first, before it's repeated everywhere. The epic only covers `riviere query domains` and `riviere query entry-points`.

**Priority signal:** None confirmed

**Dependencies:** None confirmed

---

## Summary

The other `riviere query` commands would print something that a person can read when they're run without `--json`. They'd use the format that the maintainer chose for the 2 commands of the epic, which is a total followed by aligned columns.

The message about a graph file that's missing or can't be read would become readable too, for every query command. Today, it's a line of JSON, even without `--json`.

## Why this may matter

The other query commands have the same problem: `components`, `orphans`, `search` and `trace` don't print anything without `--json` either. The 2 commands of the epic don't print anything without `--json`, so a new user thinks that the extraction failed.

The maintainer confirmed that the readable message about the graph file is needed later. The commands themselves are probably needed.

## Open questions

- Does the format of the first 2 commands work well enough to repeat it?

## Links

- [Problem definition of "Readable query output"](../../../tools/software-factory-v1/artifacts/planning/PRDs/readable-query-output/problem-definition.md)
- [Solution exploration of "Readable query output"](../../../tools/software-factory-v1/artifacts/planning/PRDs/readable-query-output/solution-exploration.md)
