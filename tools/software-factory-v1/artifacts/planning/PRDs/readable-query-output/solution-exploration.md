# Readable query output

## Problem anchor

`riviere query domains` and `riviere query entry-points` don't print anything without `--json`. A new user who checks an extraction with them concludes that the graph is empty. They then start to repair an extraction that worked.

## Research scope and sources

The research had 2 directions. The first one was the other riviere commands, so that the output feels the same everywhere. The second one was gh, which is GitHub's command line tool. Its lists are plain and easy to scan.

The riviere commands were run on the example graph in `packages/riviere-schema/published-language/examples/ecommerce-complete.json`.

| Source | Type | Why it's included | Finding |
| --- | --- | --- | --- |
| The query commands in `apps/cli/src/features/query/entrypoint` | internal | They're the closest relatives of the 2 commands. | The 4 other query commands are `components`, `orphans`, `search` and `trace`. None of them prints anything without `--json`. |
| The dry run of extract in `apps/cli/src/features/extract/entrypoint/extract/extract-output-formatter.ts` | internal | It's the only riviere command that prints a plain list of domains. | It prints a line per domain, such as `orders: API(2), UseCase(7)`. There isn't a total. |
| The failure message in `apps/cli/src/infra/cli/presentation/query-graph-load-failure-output.ts` | internal | It shows what a person sees when the graph can't be loaded. | The message is a line of JSON, even without `--json`. The command exits with 0. |
| [The gh manual about formatting](https://cli.github.com/manual/gh_help_formatting) | open source | gh has readable output by default, as well as a `--json` option. | A list starts with a total, such as "Showing 23 of 23 open pull requests". Aligned columns follow. |
| [The gh code for an empty list](https://github.com/cli/cli/blob/trunk/pkg/cmd/pr/shared/display.go) | open source | An empty list is the case that new users misread today. | gh prints a sentence, such as "no open pull requests in cli/cli". |
| [The gh design guide](https://github.com/cli/cli/blob/trunk/docs/primer/components/README.md) | open source | It explains the choices behind the lists. | It recommends tables for lists. An empty list needs a message. |

## Existing solutions

**The other riviere commands** hardly offer an example to follow, because most of them are silent as well. The lines of the dry run are short and fit domains. They don't fit entry points, which don't have any counts. The risk they show is that every command invents a format when there isn't a shared one.

**gh** fits the problem well. The total comes first, so a reader sees at once that something was found. The columns are easy to scan. gh also uses colours and column headings. It opens long lists in a pager. This epic doesn't need any of that.

## Candidate approaches

### Option A: riviere lines

- Concept: one line per domain, in the form that the dry run of extract already uses.
- Who it helps: new users who know the dry run.
- What changes for them: they see each domain and the number of components per type.
- What it borrows or avoids: it borrows the form of the dry run in `apps/cli/src/features/extract/entrypoint/extract/extract-output-formatter.ts`.
- Trade-off: the 2 commands need different forms, because entry points don't have any counts.
- Risk: the reader has to add up the types to find the number of components.

### Option B: gh list

- Concept: the total on the first line, then a row per item in aligned columns.
- Who it helps: new users who check an extraction by hand.
- What changes for them: the first line shows whether anything was found. The rows show what it is.
- What it borrows or avoids: it borrows the total and the columns from [gh](https://cli.github.com/manual/gh_help_formatting), as well as the message for an empty list. It avoids the colours and the pager.
- Trade-off: the output looks different from the dry run of extract.
- Risk: the total only helps somebody who knows which number to expect.

## Selected product concept

The maintainer chose the gh list, limited to the total and the aligned columns. It fits the problem because the first line answers the question that the silence leaves open. The same form works for both commands, so the other query commands could use it later.

This is what `riviere query domains` could print for the example graph:

```text
7 domains

ui              1 component
bff             2 components
orders         23 components
inventory      12 components
payment         9 components
shipping       12 components
notifications   5 components
```

This is what `riviere query entry-points` could print for the same graph:

```text
4 entry points

UI      Place Order Form             ui
API     PUT /shipments/:id/dispatch  shipping
API     POST /orders/:id/cancel      orders
Custom  Update Tracking Cron         shipping
```

An entry point has a column for its type, then one for its name. The last column is its domain.

## Product paths

### Happy path

1. A new user extracts an application by following the docs.
2. They run `riviere query domains`.
3. The first line shows how many domains there are.
4. Below it, they read the name of each domain and the number of components in it.
5. They see whether the result looks complete, so they know whether their configuration has to change.
6. They run `riviere query entry-points` and read its total and its rows in the same way.

### Unhappy paths and edge cases

- The graph doesn't contain any domains: the command prints a sentence, such as "No domains found."
- The graph doesn't contain any entry points: the command prints a similar sentence, such as "No entry points found."
- A domain doesn't have any components: it's in the list with 0 components, so the reader can see it there. There isn't an extra warning.
- A domain is missing from the graph: the total is lower than the reader expects. The command can't show more than that, because it only knows the domains in the graph.
- The list is longer than the screen: everything is printed, because the terminal can scroll back.
- The graph file is missing or can't be read: the person sees the same line of JSON as today, because this epic doesn't change that message.

## No-gos and exclusions

- The other query commands are probably needed later, because the format is tried on 2 commands first: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
- Colours aren't needed. The same applies to new options and to an extra dependency.
- A warning about domains with 0 components isn't needed, because the list already shows them.
- Shortening or paging a long list isn't needed, because the terminal can scroll back.
- The output with `--json` stays exactly as it is, because scripts and agents depend on it.
- The message about a graph file that's missing or can't be read stays as it is, because it isn't part of this epic. A readable version is needed later: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
- The docs only change where they show these 2 commands.
- The epic has room for at most 2 deliverables.

## Risk review

| Risk | Confidence | Evidence | Open concern | Next step |
| --- | --- | --- | --- | --- |
| Value | Medium | The maintainer changed a correct configuration because of the silence. New users post issues or stop. There aren't any numbers. | The total only helps a reader who knows which number to expect. | Run both commands after an extraction of the demo app and compare the total with the domains it should have. |
| Usability | High | gh prints this kind of list. The maintainer finds it plain and easy to scan. | Nobody has seen the columns without headings yet. | Show the output to somebody who hasn't used riviere before. |
| Feasibility | High | `--json` already returns every value that the 2 lists need. | Aligning the columns has to work without an extra dependency. | Confirm this in the architecture. |
| Business viability | High | The epic stays within 2 deliverables. The output with `--json` doesn't change. | A mistake in the format would be repeated when the other query commands copy it. | Look at the format again before the other commands follow. |

## Risky assumptions

- A new user knows roughly how many domains to expect. If they don't, a missing domain still goes unnoticed.
- Nobody reads the output without `--json` in a script. If somebody does, a later change to the text would break that script.

## Rejected options

- The riviere lines were rejected. They would match the dry run of extract, but the maintainer prefers a list that starts with the total.

## Open discovery questions

There aren't any open discovery questions.
