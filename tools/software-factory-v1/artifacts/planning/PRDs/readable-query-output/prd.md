# Readable query output

## 1. Problem summary

`riviere query domains` and `riviere query entry-points` don't print anything without `--json`. New users run them as soon as they have a graph, to see whether the extraction found what they expected. They take the silence as a sign that the graph is empty, so they start to repair a configuration that was correct. It costs them about 10 minutes and some of their trust in the tool. Some of them post an issue or stop using riviere at that point.

## 2. Product decision

Both commands print a readable list without `--json`. The list starts with the total. Below it, there's a row per item in aligned columns. The form is borrowed from the lists of gh. It doesn't have the colours, the column headings or the pager of gh.

## 3. Terminology

- **Total:** the number of domains or entry points in the graph. It's the first line of the list.

A domain, a component and an entry point mean what `docs/architecture/domain-terminology/contextive/definitions.glossary.yml` defines.

## 4. Users and use cases

- A new user who sets up an extraction by hand: see which domains are in the graph, so that they can judge whether it looks complete.
- The same user: see which entry points are in the graph and recognise the ones they know.
- A script or an agent: read the output with `--json`, exactly as it does today.

## 5. Product requirements

The list of domains:

- `riviere query domains` prints the total on the first line, such as "7 domains".
- Below the total, each domain has a row with its name and its number of components, such as "orders 23 components".
- A domain without any components has a row as well. It shows 0 components.

The list of entry points:

- `riviere query entry-points` prints the total on the first line, such as "4 entry points".
- Below the total, each entry point has a row, such as "API POST /orders/:id/cancel orders". The columns are the type of the entry point, its name and its domain.

Both lists:

- The values of a column start or end at the same position in every row. A row with characters that a terminal shows wider than others, such as Japanese text or some emojis, is an exception. The next column can move in that row.
- A count of 1 has a singular noun, such as "1 domain" or "1 component".
- The rows have the same order as the graph, which is also the order of the output with `--json`.
- A row that's wider than the terminal wraps. The command never cuts off a name.
- The text is the same on a screen and in a file.
- When the graph doesn't contain any entry points, the command only prints "No entry points found." It exits with 0. A graph always contains at least 1 domain, so the list of domains is never empty.
- The output with `--json` is identical to the output before this epic.

The explanation for new users:

- The help text of both commands describes the readable output.
- The docs show an example of the readable output beside both commands.

## 6. Non-goals

- The other query commands keep their current output, because the format is tried on 2 commands first. They're probably needed later: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
- The message about a graph file that's missing or can't be read stays a line of JSON. A readable message is needed later: `project-memory/ideas/readable-output-for-other-query-commands/idea.md`
- There aren't any colours, new options or extra dependencies.
- There isn't a warning about a domain with 0 components, because the reader can see it in the list.
- A list doesn't show the id of an entry point. Tracing is a separate step, for which `--json` returns the id.
- An entry point with a custom type is shown as "Custom" rather than by the name of that type.
- A long list isn't shortened or opened in a pager, because the terminal can scroll back.
- The docs don't change anywhere else than where they show these 2 commands.
- The epic doesn't become larger than 2 deliverables.

## 7. Success criteria

Somebody who doesn't know this epic can check all of these:

- With the graph of the demo app, `riviere query domains` prints a total that equals the number of domains in the configuration of the demo app.
- With the same graph, `riviere query entry-points` prints a total. The person finds an entry point that they know in the rows.
- Both commands print aligned columns without `--json`.
- For the same graph, the output with `--json` is identical before and after this epic.
- For a graph without entry points, the person reads "No entry points found."
- The help text and the docs of both commands show what the person sees on their screen.

## 8. Open product questions

There aren't any open product questions.

## 9. Architecture questions

- Where does the code that turns a list into readable text belong? Both commands need it now, while the other query commands may need it later.
- How does the example output get into the docs? The page `apps/docs/reference/cli/cli-reference.md` is a copy of `apps/cli/docs/generated/cli-reference.md`, which is generated from the commands.

## 10. Source traceability

- Problem definition: "Problem statement", "Who is affected", "Why the problem matters" and "Out of scope".
- Solution exploration: "Selected product concept", "Product paths" and "No-gos and exclusions".
- Answers in this stage: the order of the rows, the wrapping, the text in a file and the exit code for an empty list. They also added the help text, the docs, the entry point's id and the way to judge the result.
