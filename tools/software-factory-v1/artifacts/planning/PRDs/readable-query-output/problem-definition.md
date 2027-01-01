# Readable query output

## Problem statement

`riviere query domains` and `riviere query entry-points` don't print anything unless somebody adds `--json`. People run them to check what an extraction found, so they take the silence as a sign that the graph is empty. They then start to repair an extraction that worked.

## Who is affected

The people affected set up an extraction by hand. Most of them are new users who follow the docs.

Scripts and agents aren't affected, because they always use `--json`.

## What happens today

Both commands stay silent without `--json`. There isn't an error either: `riviere query domains` exits with 0, as if everything had been shown.

The information does exist. Somebody who needs it opens the graph file in an editor, or finds `--json` by accident. That option prints everything on a single line, which is hard for a person to read.

A graph that really is empty looks the same as a graph that isn't. When there aren't any domains or entry points, the command has to say so in a sentence, for example "No domains found."

The docs lead new users straight to the silent version, because every example shows the command without `--json` first.

## Where and when the problem occurs

The problem occurs in the terminal, straight after an extraction. That's the moment when somebody needs to know whether their configuration found all the domains or entry points.

It happened after an extraction of the demo app, for example. `riviere query domains` didn't print anything, the graph seemed to be empty and the extraction configuration was changed although it was already correct.

## Why the problem matters

A new user loses about 10 minutes and some of their trust in the tool.

For the project, the main cost is the bad first impression. Some new users post an issue about an extraction that didn't fail. Others stop at this point, so they never see what the tool can do. There aren't any numbers for how often either of these happens.

## Out of scope

- The other query commands are probably needed later. The format will be tried on 2 commands before it's repeated everywhere: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
- The output with `--json` won't change. Scripts and agents depend on it, so it has to keep working exactly as it does now.
- Anything that would make this epic larger than 2 deliverables is excluded, because it has to stay small.
