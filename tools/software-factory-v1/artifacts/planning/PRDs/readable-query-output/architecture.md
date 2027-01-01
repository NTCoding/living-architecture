# Readable query output

## 1. Product feasibility check

The product is feasible as approved. These are the technical problems:

- Both commands only print something when `--json` is set. The queries behind them already return everything that the lists need.
- The command line app doesn't have any code that prints text in columns.
- Both commands print their JSON directly, whereas the rules for changed code separate formatting from printing. That's why the JSON of these 2 commands has to move as well.
- The reference page in the docs is generated from the help text. The generator drops everything after an empty line in an example, which means it would lose the rows of a list.

The change to the generator stays small, because it only has to read an extra block of the help text. That's why the docs don't need an example that's written by hand.

## 2. Ownership and boundaries

| Responsibility | Option | Owner | What changes there | Trade-off | Decision |
| --- | --- | --- | --- | --- | --- |
| Total and aligned columns | A | Presentation code of the whole CLI, `apps/cli/src/infra/cli/presentation` | It gets a formatter for lists. The text output and its writer are new as well. | The code can't know anything about domains or entry points | Chosen, because other commands can use it later without copying anything |
| Total and aligned columns | B | Shared code of the query commands | The same code, but inside the query feature | Only the query commands could use it | Rejected, because nothing in it is specific to a query |
| Total and aligned columns | C | Each command | Both commands align their own columns | There's no shared code, but the alignment exists twice | Rejected, because every later command would copy it again |
| Words and columns of a list | A | A formatter per command, beside its entrypoint | 2 new formatters | 2 small files more | Chosen, because each command decides what its list looks like |
| Words and columns of a list | B | The entrypoint of each command | The action describes its own rows | There are fewer files, but the entrypoint also becomes responsible for presentation | Rejected, because `docs/architecture/adr/ADR-002-allowed-folder-structures.md` requires a formatter for it |
| JSON of these 2 commands | A | The same formatter and writer as the list | The direct calls of `console.log` disappear from both entrypoints | The change is larger than the readable list alone | Chosen, because each command then works in one way |
| JSON of these 2 commands | B | The entrypoints, as today | Nothing | The change is smaller, but each command prints in 2 ways | Rejected for that reason |
| Example output in the docs | A | The generator, `apps/cli/scripts/generate-docs.ts` | It reads an extra block of the help text | The generator gets a little larger | Chosen, because the change stays small. The example also comes straight from the help text. |
| Example output in the docs | B | A page that's written by hand | A new example in the docs | The generator stays as it is, but the example can become outdated | Rejected, because it was only meant for a large change to the generator |

The data only has one valid owner. `ListDomains` and `ListEntryPoints` already return it in the order of the graph, which means that a new query would duplicate them. Only the command line app and its docs change.

## 3. Component design

### The chosen design: columns as functions of the item

Each command will describe its list as a layout. That's where its words are, as well as a function per column. The shared `formatList` will turn the items and that layout into the finished text. The JSON will become a `TextOutput` too, which means that one response writer is enough for everything that both commands print. The first deliverable will contain the shared code and the list of domains, while the second one will contain the list of entry points.

#### Change to the domain model

The domain model doesn't change, because the total and the columns only present the `DomainList` and the `EntryPointList` that the queries already return.

#### Runtime calls

```text
createDomainsCommand (changed)
  ├─ listDomains.execute({ graphPathOption }) (existing)
  ├─ formatDomains(result, options) (new)
  │  ├─ formatQueryGraphLoadFailure(result) (existing)
  │  ├─ formatSuccess(result) (existing)
  │  ├─ JSON.stringify(response) (existing)
  │  └─ formatList(result.domains, layout) (new)
  │     ├─ alignColumn(column, items) (new)
  │     │  ├─ alignCounts(column, items) (new)
  │     │  │  ├─ widestOf(counts) (new)
  │     │  │  └─ countWithNoun(count, noun, width) (new)
  │     │  └─ widestOf(texts) (new)
  │     └─ countWithNoun(total, noun) (new)
  └─ writeTextOutput(output) (new)
     └─ console.log(output.text) (existing)

createEntryPointsCommand (changed)
  ├─ listEntryPoints.execute({ graphPathOption }) (existing)
  ├─ formatEntryPoints(result, options) (new)
  │  ├─ formatQueryGraphLoadFailure(result) (existing)
  │  ├─ formatSuccess(result) (existing)
  │  ├─ JSON.stringify(response) (existing)
  │  └─ formatList(result.entryPoints, layout) (new)
  └─ writeTextOutput(output) (new)

extractCommandInfo in generate-docs.ts (changed)
  ├─ readHelpText(command) (new)
  ├─ parseExamplesFromHelpText(helpText) (existing)
  └─ parseExampleOutput(helpText) (new)
```

#### Components

| Component | Layer and path | Status | Role | Responsibilities | Estimated size |
| --- | --- | --- | --- | --- | --- |
| `createDomainsCommand` | entrypoint, `apps/cli/src/features/query/entrypoint/domains/entrypoint.ts` | changed | `cli-entrypoint` | It will pass the result of the query to the formatter, then pass the output to the writer. Its help text will describe the list and show an example. | small |
| `CreateDomainsCommandEntrypointDependencies` | entrypoint, same file | changed | `cli-entrypoint-dependencies` | `formatDomains` and `writeTextOutput` will replace the 2 formatters that are in it today. | small |
| `formatDomains` | entrypoint, new file format-domains.ts beside the entrypoint | new | `cli-output-formatter` | It will return the JSON about a graph that can't be loaded, whether `--json` is set or not. Otherwise it will return the JSON of the result or the list. The JSON will come from the same calls as today. The words and the columns of the domains will be in this file. | small |
| `createEntryPointsCommand` | entrypoint, `apps/cli/src/features/query/entrypoint/entry-points/entrypoint.ts` | changed | `cli-entrypoint` | It will change in the same way as `createDomainsCommand`. | small |
| `CreateEntryPointsCommandEntrypointDependencies` | entrypoint, same file | changed | `cli-entrypoint-dependencies` | `formatEntryPoints` and `writeTextOutput` will replace the 2 formatters that are in it today. | small |
| `formatEntryPoints` | entrypoint, new file format-entry-points.ts beside the entrypoint | new | `cli-output-formatter` | It will make the same choice as `formatDomains`. Its layout will have a text column for the type of an entry point, then one for its name. The last column will be its domain. | small |
| `formatList` | infra, new file format-list.ts in `apps/cli/src/infra/cli/presentation` | new | `cli-response-formatter` | It will write the total and align the columns. An empty list will only show the sentence from the layout. It won't look up a width by the index of a column, because the compiler requires an untestable branch for that. | small |
| `TextOutput` | infra, new file text-output.ts in the same folder | new | `cli-output` | It will contain the finished text without the new line at the end. | small |
| `writeTextOutput` | infra, new file write-text-output.ts in the same folder | new | `cli-response-writer` | It will write the text with `console.log`, which the tests of the CLI already capture. It won't set an exit code. | small |
| `formatSuccess` | infra, `apps/cli/src/infra/cli/presentation/output.ts` | existing | `cli-response-formatter` | It wraps the result in the JSON envelope. The other commands use it too. | small |
| `formatQueryGraphLoadFailure` | infra, `apps/cli/src/infra/cli/presentation/query-graph-load-failure-output.ts` | existing | `cli-output-formatter` | It wraps a failure to load the graph in the JSON envelope. | small |
| `ListDomains` and `ListEntryPoints` | queries, `packages/riviere-builder/use-cases/src/features/query/queries` | existing | `query-model-use-case` | They return the domains and the entry points in the order of the graph. | small |
| `createProgram` | shell, `apps/cli/src/shell/cli.ts` | changed | `main` | It will pass the new formatters and the writer to both commands. | large |
| Generator of the reference docs | script, `apps/cli/scripts/generate-docs.ts` | changed | none, because it's a script outside the source folder | It will read the lines below `Example output:` in a help text. It will write them in a separate `text` block below the examples of the command. `readHelpText` will replace `extractExamples`. | medium |

#### Code stress test

This design doesn't change any domain behaviour, so there's no domain code. The code below follows `riviere query domains` from the command to the aligned rows. The last function reads the example for the docs.

```typescript
// apps/cli/src/features/query/entrypoint/domains/entrypoint.ts
export function createDomainsCommand(
  dependencies: CreateDomainsCommandEntrypointDependencies,
): Command {
  return new Command('domains')
    .description('List domains with component counts')
    .addHelpText(
      'after',
      `
Prints the number of domains, then a row per domain with its number of components.

Examples:
  $ riviere query domains
  $ riviere query domains --json

Example output:
  3 domains

  orders    12 components
  payment    1 component
  shipping   0 components
`,
    )
    .option('--graph <path>', dependencies.getDefaultGraphPathDescription())
    .option('--json', 'Output result as JSON')
    .action(async (options: DomainsOptions) => {
      const result = dependencies.listDomains.execute({ graphPathOption: options.graph })
      dependencies.writeTextOutput(dependencies.formatDomains(result, options))
    })
}

// apps/cli/src/features/query/entrypoint/domains/format-domains.ts
export function formatDomains(
  result: ListDomainsResult,
  options: { readonly json?: boolean },
): TextOutput {
  if ('kind' in result) return { text: JSON.stringify(formatQueryGraphLoadFailure(result)) }
  if (options.json) return { text: JSON.stringify(formatSuccess(result)) }
  return formatList(result.domains, {
    noun: { singular: 'domain', plural: 'domains' },
    whenEmpty: 'No domains found.',
    columns: [
      { kind: 'text', textOf: (domain) => domain.name },
      {
        kind: 'count',
        countOf: (domain) => domain.componentCounts.total,
        noun: { singular: 'component', plural: 'components' },
      },
    ],
  })
}

// apps/cli/src/infra/cli/presentation/format-list.ts
interface CountedNoun {
  readonly singular: string
  readonly plural: string
}

type ListColumn<Item> =
  | { readonly kind: 'text'; readonly textOf: (item: Item) => string }
  | {
      readonly kind: 'count'
      readonly countOf: (item: Item) => number
      readonly noun: CountedNoun
    }

interface ListLayout<Item> {
  readonly noun: CountedNoun
  readonly whenEmpty: string
  readonly columns: readonly ListColumn<Item>[]
}

export function formatList<Item>(items: readonly Item[], layout: ListLayout<Item>): TextOutput {
  if (items.length === 0) return { text: layout.whenEmpty }
  const cells = layout.columns.map((column) => alignColumn(column, items))
  const rows = items.map((item) => cells.map((cellOf) => cellOf(item)).join('  ').trimEnd())
  return { text: [countWithNoun(items.length, layout.noun), '', ...rows].join('\n') }
}

function alignColumn<Item>(
  column: ListColumn<Item>,
  items: readonly Item[],
): (item: Item) => string {
  const textOf = column.kind === 'text' ? column.textOf : alignCounts(column, items)
  const width = widestOf(items.map(textOf))
  return (item) => textOf(item).padEnd(width)
}

function alignCounts<Item>(
  column: Extract<ListColumn<Item>, { readonly kind: 'count' }>,
  items: readonly Item[],
): (item: Item) => string {
  const width = widestOf(items.map((item) => String(column.countOf(item))))
  return (item) => countWithNoun(column.countOf(item), column.noun, width)
}

function countWithNoun(count: number, noun: CountedNoun, width = 0): string {
  return `${String(count).padStart(width)} ${count === 1 ? noun.singular : noun.plural}`
}

function widestOf(texts: readonly string[]): number {
  return texts.reduce((widest, text) => Math.max(widest, text.length), 0)
}

// apps/cli/scripts/generate-docs.ts
function parseExampleOutput(helpText: string): readonly string[] {
  const lines = helpText.trimEnd().split('\n')
  const heading = lines.indexOf('Example output:')
  return heading === -1 ? [] : lines.slice(heading + 1).map((line) => line.replace(/^ {2}/, ''))
}
```

#### New dependencies

There aren't any. `padStart` and `padEnd` of JavaScript are enough to align the columns.

#### Code shape

```text
apps/cli/
├─ src/
│  ├─ features/query/entrypoint/
│  │  ├─ domains/
│  │  │  ├─ entrypoint.ts                (changed)
│  │  │  ├─ format-domains.ts            (new)
│  │  │  └─ domains.spec.ts              (changed)
│  │  └─ entry-points/
│  │     ├─ entrypoint.ts                (changed)
│  │     ├─ format-entry-points.ts       (new)
│  │     └─ entry-points.spec.ts         (changed)
│  ├─ infra/cli/presentation/
│  │  ├─ format-list.ts                  (new)
│  │  ├─ format-list.spec.ts             (new)
│  │  ├─ text-output.ts                  (new)
│  │  ├─ write-text-output.ts            (new)
│  │  └─ write-text-output.spec.ts       (new)
│  └─ shell/cli.ts                       (changed)
├─ scripts/generate-docs.ts              (changed)
└─ docs/generated/cli-reference.md       (changed, generated)
apps/docs/reference/cli/cli-reference.md (changed, copied)

New tests in domains.spec.ts and entry-points.spec.ts:
  the list, in place of the test that expects no output
  the sentence for an empty graph
  the exact line of JSON with --json
  the exact line of JSON for a missing graph, without --json
  the example in the help text equals the output for the same graph
```

### Roles and locations

| Element | Kind | Role | Location | Change | Confidence | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `createDomainsCommand` | function | `cli-entrypoint` | `apps/cli/src/features/query/entrypoint/domains` | changed | High | It doesn't decide what the list looks like |
| `CreateDomainsCommandEntrypointDependencies` | interface | `cli-entrypoint-dependencies` | same file | changed | High | An entrypoint may only call what's in this interface |
| `formatDomains` | function | `cli-output-formatter` | `apps/cli/src/features/query/entrypoint/domains` | new | High | It decides what the command presents |
| `createEntryPointsCommand` | function | `cli-entrypoint` | `apps/cli/src/features/query/entrypoint/entry-points` | changed | High | The same as the other command |
| `CreateEntryPointsCommandEntrypointDependencies` | interface | `cli-entrypoint-dependencies` | same file | changed | High | The same as the other command |
| `formatEntryPoints` | function | `cli-output-formatter` | `apps/cli/src/features/query/entrypoint/entry-points` | new | High | It decides what the command presents |
| `formatList` | function | `cli-response-formatter` | `apps/cli/src/infra/cli/presentation` | new | High | It only formats content that a command has already chosen |
| `TextOutput` | interface | `cli-output` | `apps/cli/src/infra/cli/presentation` | new | High | A formatter returns it and a writer accepts it |
| `writeTextOutput` | function | `cli-response-writer` | `apps/cli/src/infra/cli/presentation` | new | High | It's the only new code that prints |
| `createProgram` | function | `main` | `apps/cli/src/shell` | changed | High | It passes the new functions to the commands |

Pattern: "CLI Invoking Query Model Use Case" in `.riviere/canonical-role-configurations.md`. The locations are allowed by `.riviere/configurations/app.ts`.

### Tangled responsibilities

Both entrypoints choose the output and print it themselves today. The design solves that, because the formatter makes the choice before the writer prints the text. The other query commands keep the same mix, because this epic doesn't change them.

### Rejected options

- **The list and the writer in the output file that every command already uses**
  - New components: `formatDomains`, `formatEntryPoints`, `CommandOutput`, `formatReadableList`, `writeOutput`
  - Changed components: the same ones as in the chosen design
  - Difference: the shared code becomes part of `apps/cli/src/infra/cli/presentation/output.ts`. The entrypoint still chooses between the list and the JSON. The writer turns the JSON into text. The example output in the help text is directly below its command.
  - Reason: it needs the fewest new files, but the entrypoint keeps a separate path for every outcome. The output file also becomes responsible for printing.
- **Small text functions that each command combines**
  - New components: `formatDomainList`, `formatEntryPointList`, `formatTotal`, `formatCounts`, `formatColumns`, `formatSections`, `TextOutput`, `writeTextOutput`, `writeSuccessOutput`, `writeErrorOutput`
  - Changed components: the same ones as in the chosen design
  - Difference: the shared functions only work with numbers and lines of text, which means each one can be reused separately. The JSON never becomes text, because 2 separate writers print it.
  - Reason: it has 10 new components instead of 5. Each command also has to put the total above the rows itself, which lets a later command choose another order.

## 4. Feasibility confirmations

These things were confirmed in the code:

- The result in `packages/riviere-builder/use-cases/src/features/query/queries/list-domains-result.ts` contains every domain and its number of components.
- The result in `packages/riviere-builder/use-cases/src/features/query/queries/list-entry-points-result.ts` contains all 3 columns of the entry points.
- A domain that's declared in the graph without any components is returned with 0 components.
- The list formatter prints the 2 approved example lists for `packages/riviere-schema/published-language/examples/ecommerce-complete.json`. It prints the sentence for an empty list too.
- The failure to load a graph file is printed as JSON today, even when `--json` isn't set. The exit code is 0.
- Presentation code of the whole CLI may not import application or domain code, according to `.riviere/configurations/app.ts`. `formatList` doesn't, because it accepts any item.
- `project-memory/architecture/memories/prefer-layer-based-rules.md` only allows generic code in infra. `project-memory/architecture/memories/ddd-modelling-trade-offs-from-riviere-workflows.md` keeps decisions about CLI output at the boundary of the CLI. The design follows both.

These risks are left:

- The help text and the real output can drift apart. A test per command compares them.
- A changed generator can change the docs of other commands. Only the 2 commands of this epic may change in the generated page.
- Wide characters move the next column in their row. The PRD allows that exception.

## 5. Product impact notes

The architecture doesn't change the product.

## 6. Task generation consequences

- The shared code has to exist before the second command can use it. That's why it belongs to the deliverable with the list of domains.
- `formatList`, `TextOutput` and `writeTextOutput` go into `apps/cli/src/infra/cli/presentation`. Their roles are in the table above. The formatter of a command goes beside its entrypoint.
- The formatter of a command handles every outcome, which includes a graph that can't be loaded.
- The JSON comes from `formatSuccess` and `formatQueryGraphLoadFailure`, which don't change.
- Both specs contain a test that doesn't expect any output without `--json`. A test of the list replaces it.
- The help text has a block that starts with "Example output:". The generator writes that block below the examples.
- The generated page and its copy in `apps/docs/reference/cli/cli-reference.md` are updated in the same deliverable as the help text.

This must stay true in every deliverable:

- The output with `--json` is identical to the output before this epic, character by character.
- The line of JSON for a graph file that can't be loaded is identical too, whether `--json` is set or not.
- The exit code is 0, also for an empty list.
- No other command changes its output or its docs.
- The packages behind the command line app don't change.

These designs are forbidden:

- An entrypoint that chooses words or columns, because ADR-002 requires a formatter for that.
- A writer that accepts the result of a query, because changed code has to go through a formatter and an output first.
- Shared list code that mentions domains or entry points, because infra may not know them.
- An extra dependency or a table of wide characters, because the moved column is accepted.

The action of `riviere query domains` before the change:

```typescript
.action(async (options: DomainsOptions) => {
  const result = listDomains.execute({ graphPathOption: options.graph })

  if ('kind' in result) {
    console.log(JSON.stringify(dependencies.formatQueryGraphLoadFailure(result)))
    return
  }

  if (options.json) {
    console.log(JSON.stringify(dependencies.formatSuccess(result)))
  }
})
```

The same action after the change:

```typescript
.action(async (options: DomainsOptions) => {
  const result = dependencies.listDomains.execute({ graphPathOption: options.graph })
  dependencies.writeTextOutput(dependencies.formatDomains(result, options))
})
```
