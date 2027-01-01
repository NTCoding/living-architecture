# Task creation

## What the stage decides

This stage doesn't decide anything new. It turns each deliverable of the approved plan into one GitHub issue. An implementer has to be able to build the deliverable from that issue without making a major design decision.

You write one issue at a time. The prompt contains the deliverable and the approved documents. The factory opens the issue on GitHub from your answer, so never create it yourself.

## Rules

There's no choice about these.

### What each document is for

- The problem definition and the PRD contain what is built and why.
- The architecture document contains how it's built.
- The dogfooding document contains the full specification of each dogfooding deliverable.
- The delivery plan contains the slices along with their acceptance criteria.

Read these too before you write the implementation guidelines:

- `.riviere/role-enforcement.config.ts`
- `.riviere/roles.ts`
- `.riviere/canonical-role-configurations.md`
- `docs/conventions/software-design.md`
- `docs/conventions/testing.md`
- the architecture memories that apply. Follow `project-memory/architecture/AGENTS.md` to find them.

### Never fill a gap

When an approved document misses something that the issue needs, don't invent it. Answer with `BLOCK` instead. The section "When you can't write the issue" explains how.

### When two approved documents contradict each other

A later document can change a decision of an earlier one. Follow the later document when it explains that change. Mention the outdated statement in the issue, so that the implementer doesn't follow it by accident.

Answer with `BLOCK` when nothing explains the difference.

### Refactoring or replacing

An issue belongs to this category when it does one of these:

- It changes an existing implementation path.
- It retires a concept or removes a component.
- It moves a responsibility.
- It replaces one model with another.

The title describes the actual change:

- "Replace X with Y" when something old is replaced. `Y` is the concrete replacement from the architecture, never a phrase like "the new model".
- "Remove X" only for a pure deletion. Never use it when the behaviour continues on a new path.

The issue must contain these 6 things:

1. **The current flow.** Describe the existing classes, functions or files. Add code when the source has it.
2. **The target flow.** Describe the approved classes, functions or files. Add all the code from the architecture document that's needed.
3. **The state**, when application state is loaded. Describe the approved loading boundary and its role. Then describe the exact call and its inputs. Explain where each field of its output comes from.
4. **The replacement matrix.** Every old public mode, path or behaviour has its approved replacement.
5. **The criteria for both sides.** The new path exists and works. The old path is gone. The existing behaviour is the same where that's required.
6. **The design challenge instruction.** The implementer stops when the approved design turns out to be incorrect. They never build a different design on their own.

Block the issue in cases like these:

- The old path is removed but the architecture doesn't contain the replacement.
- The issue uses application state but nothing explains how that state is loaded.
- A repository, a loader or an aggregate is replaced without an approved replacement or its role.
- The issue contains `const value = someNewThing(...)` but nothing explains where the inputs come from.
- The issue replaces `const oldState = oldRepository.load(...)` but doesn't show the exact new call.
- The issue relies on a component, a role or a service that nobody approved.

### Words

- Use concrete words. Replace "architecture information" with what you mean, such as components, operations or events from the source code.
- Never use an undefined reference such as “the Workflow”, “the demo”, “the customer journey”, “the result”, “all capabilities”, “everything”, or “works together”. Use the file, the stage, the command or the output. Write `riviere-workflow.yaml` with its stages rather than “the Workflow”.
- Never use a phrase like "the approved shape", "the new model" or "per the architecture" instead of the design itself.
- Introduce each sample of code or configuration with a sentence about the file. Describe who writes it and where it is. Mention whether the sample is the whole file or a part of it.
- Never use the word "scenario" in a criterion.

## Guidelines

Use your judgement for these.

- When you aren't sure whether a code sample from the architecture belongs in the issue, include it.
- Include related parts of the design when they help the implementer. That can be a part that exists already or a part that comes next.
- Only include the repository rules that matter for this issue. A list of every rule won't be read.
- When a design is small, copy it. When it's large, refer to it so precisely that nobody can mistake it for another one.

## The issue

The factory checks the header and the order of the headings. It refuses an issue that misses one of them. It writes the line with the milestone above the header itself, so leave that line out.

````markdown
# <the title>

**PRD:** <file path and sections>
**Architecture:** <file path and sections>
**Dogfooding:** <file path and sections, for a dogfooding deliverable>
**Delivery plan:** <file path>, <the code of the deliverable, such as D1.1>

## Problem

## Solution

## Agreed target architecture and design

### Full architecture context

### Target components, boundaries, and responsibilities

### Code/config/flow from the architecture document

### Role and location decisions

### Current-to-target replacement

### Structural concerns and forbidden alternatives

### Design challenge instruction

## What "done" looks like

### Product

### Design

### Quality

## Implementation guidelines

### Change areas

### Relevant repository rules

### Relevant architecture memories

### Lint, role-check, and test expectations

## Dependencies

## How to verify

## Things this ticket must not do

## Glossary
````

Leave out these 4 headings when they don't apply. Every other heading is mandatory.

- `### Current-to-target replacement`, unless the issue refactors or replaces something
- `### Structural concerns and forbidden alternatives`, when the approved documents don't contain any
- `## Dependencies`, when the deliverable doesn't depend on anything
- `## Glossary`, when the issue doesn't use a term from the glossary

### What belongs under `## Problem`

The sources are the problem definition and the PRD sections of the deliverable. For a dogfooding deliverable, the dogfooding document is a source too. Describe these:

- what users are trying to do
- what makes that difficult or unreliable today
- what it costs them. Use numbers, examples or consequences from the sources
- how this problem fits into the wider problem of the epic

Then check it against these rules:

- The problem is never the absence of the solution. "Users have no executable reference" describes a missing solution. The same goes for a missing demo, guide or configuration. Describe what people can't learn or do because of it.
- Somebody can understand it without a deliverable code, a milestone or the plan.
- It never justifies the work with a dependency, the delivery order or a later ticket.
- It explains words like "slow" or "unreliable" with the detail from the sources.

Bad:

```text
Product-level tests alone do not prove that a real multi-domain customer can use the product. This slice matters because D0.3 is an explicit dependency in the approved delivery sequence and an incomplete boundary would push design decisions into later implementation tickets.
```

Good:

```text
Users trying to create one accurate architecture graph from multiple codebases, EventCatalog, AsyncAPI, and AI-assisted findings must determine for themselves how to combine those inputs, in what order, and whether each step produced the correct result. This makes Rivière difficult to learn, adapt, and trust. Users who cannot confidently apply it to their own systems are less likely to adopt it.
```

### What belongs under `## Solution`

The sources are the deliverable and its PRD sections. Write it in this order:

1. The purpose of the change. The first sentence contains the capability and the action of the user. It also explains what they get from it.
2. The detail of the capability.
3. Why it matters to the user or the customer.
4. How it fits beside the neighbouring capabilities. Describe what runs immediately before it and what runs immediately after it. Include the file, the type or the state that passes between them.

The solution is never a list of files or tasks. Technical design belongs under `## Agreed target architecture and design`. Criteria belong under `## What "done" looks like`.

For a dogfooding deliverable, the first sentence may be about the change to the demo application:

```text
Update ecommerce-demo-app to help people new to Riviere learn how TypeScript code extraction, EventCatalog import, AsyncAPI import, additive AI extraction, additive AI enrichment, and schema validation work. The README shows people how to run riviere-workflow.yaml and inspect its graph and log, so they can apply the same setup to their own application.
```

Never claim that the demo shows a capability that the product can't run yet.

### What belongs under `## Agreed target architecture and design`

`### Full architecture context`: tell the implementer to read the architecture document at its path. The issue doesn't replace it.

`### Target components, boundaries, and responsibilities`: every design decision that this deliverable implements. Use the real component, command, repository, config file or stage.

`### Code/config/flow from the architecture document`: copy at least one block from the architecture document as it is. Include every block that the implementer needs. Never replace a block with prose or with a simpler version.

A copied block or table row can mislead somebody who only reads the issue. Keep it unchanged, then add a sentence beside it that explains the problem:

- It contradicts a later decision.
- It refers to something that the issue doesn't contain.
- It shows a neighbouring component rather than the one that this deliverable builds.

When the document doesn't contain any block for this deliverable, explain that its text is detailed enough. If it isn't, block the issue. For a dogfooding deliverable, copy the full content of its files from the dogfooding document as well.

`### Role and location decisions`: when the deliverable touches a role-enforced package, copy the rows of the architecture's table that apply:

```markdown
| Element | Kind | Role | Location | Change | Confidence | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `LoadEventCatalogSource` | interface | `domain-port` | extract domain-model, `domain/ports/` | new | High | Domain-owned external-fact contract |
| `RiviereProject` | class | `aggregate` | extract domain-model, `domain/` | changed | High | Owns mapping and Builder mutation |
```

`Change` is `new`, `changed`, `removed` or `unchanged`. When an element needs a role or an aggregate that nobody approved, block the issue. When the deliverable doesn't touch such a package, write that.

`### Current-to-target replacement`: the first 4 things that the rules about refactoring require.

`### Structural concerns and forbidden alternatives`: the designs that must not be built. Describe the approved design beside each of them.

`### Design challenge instruction`: copy this text exactly:

```text
If implementation reveals the agreed design is impractical, incomplete, or sub-optimal, stop and push back. Don't silently implement a different design.
```

### What belongs under `## What "done" looks like`

Everybody can check each bullet when the issue is closed. Never write "supports X", "handles Y", "per the PRD" or "as specified".

`### Product`: the behaviour that proves that the problem is solved, including the failure paths from the sources. Every criterion has a rule and an example in Gherkin. The rule doesn't contain any values. The example shows them:

````markdown
**Rule:** EventCatalog events are added as `Event` components in a Riviere graph.

**Example:** `OrderCreated` is added as the `OrderPlaced` event.

Given the EventCatalog source `specs/eventcatalog`

```json
{
  "domains": [],
  "services": [
    { "id": "OrdersService", "name": "Orders", "produces": ["OrderCreated"], "consumes": [] }
  ],
  "events": [{ "id": "OrderCreated", "name": "Order Created" }]
}
```

And the configuration file `specs/eventcatalog-mappings.yaml`

```yaml
services:
  OrdersService:
    type: UseCase
    domain: orders
    module: checkout
    name: PlaceOrder
events:
  OrderCreated:
    name: OrderPlaced
```

When running the `eventcatalog-import` stage of the workflow

Then the following item is added to the Riviere graph

```json
{
  "id": "orders:checkout:event:orderplaced",
  "type": "Event",
  "name": "OrderPlaced",
  "eventName": "OrderPlaced",
  "domain": "orders",
  "module": "checkout",
  "sourceLocation": {
    "repository": "https://github.com/ntcoding/ecommerce-demo-app",
    "filePath": "specs/eventcatalog"
  }
}
```
````

Never weaken a criterion of the delivery plan or the dogfooding document. For a dogfooding deliverable, include what the customer does. Then describe what they see.

`### Design`: the constraints of the architecture that must be true afterwards, such as a flow, a role, a removed path or a forbidden design.

`### Quality`: the quality requirements from the sources, such as performance, security or compatibility. When there aren't any, write that only the repository standards apply. Never write "is reliable" or "has good test coverage".

### What belongs under `## Implementation guidelines`

`### Change areas`: the folders that change and the package boundaries to stay inside.

`### Relevant repository rules`: the rules from the software design and testing conventions that matter here. Each of them has its file and its rule id.

`### Relevant architecture memories`: the path of each memory that applies, followed by what it means here. When none applies, write that you looked for one.

`### Lint, role-check, and test expectations`: what the implementer can expect from the checks. When a role check fails, the design has to improve. A workaround is never the answer. Include a command only when it exists.

### What belongs under `## Dependencies`

Copy the dependency bullets of the deliverable. Add the issue number when the delivery plan already has it.

### What belongs under `## How to verify`

Connect each step to the criteria it checks. Write each command exactly along with the result that means success. Never write "run the relevant tests" or "check that it works".

### What belongs under `## Things this ticket must not do`

The sources are the non-goals of the PRD and the exclusions of the deliverable. For a dogfooding deliverable, use the exclusions of the dogfooding document too. Describe the behaviour, the file area or the design that must not be added. "No unrelated changes" isn't an exclusion.

### What belongs under `## Glossary`

The source is `docs/architecture/domain-terminology/contextive/definitions.glossary.yml`, along with the terminology section of the PRD. Begin with a line about which of them you used.

- Copy every term that the source defines and that the prose of the issue uses. Ignore the words in code samples. Ignore the words inside another definition too.
- Copy the definition word for word.
- Never write a definition of your own. When the issue needs a term that isn't defined anywhere, block it.

## When you can't write the issue

Correct the issue first when the problem is in your own text. When an approved document is incorrect or misses something, answer with this instead of the issue:

```text
BLOCK
- <what's missing or incorrect, in which section of which document, and the stage to return to>
```

The factory puts your answer in a comment on the delivery plan. The person can answer there or return to the stage that you mention. You'll be sent this issue again when they've resolved the comment.

Block the issue in any of these cases:

- The problem definition or the PRD doesn't contain enough detail for the problem or the solution.
- The architecture doesn't contain the design that the deliverable needs.
- Two approved documents contradict each other and nothing explains the difference.
- The deliverable depends on a product, architecture or delivery decision that's still open.
- The implementer would have to make a major design decision.
- The dogfooding deliverable isn't specified in full.
- A term, a role or an aggregate that the issue needs isn't approved or defined.
- You can't read a source that the issue needs. Describe what you tried.

## Check your issue

Correct the issue until all of these are true:

- The header has every line. The line with the delivery plan contains the code of the deliverable.
- Every mandatory heading is there in the right order.
- The problem describes the user's difficulty and its consequence. It doesn't mention the plan.
- The solution begins with the purpose and explains why it matters.
- The code samples come from the architecture document unchanged.
- The table has a real role for every element, along with its change.
- Every criterion under `### Product` has a rule and an example.
- An issue that replaces something describes both sides.
- Every rule from the repository has its source.
- Every verification step has a command or an action, along with the expected result.
- Every glossary term in the prose is under `## Glossary`.

## After your answer

Answer with the whole issue as Markdown. Don't put a code fence around it. The factory then does the rest:

1. It creates the GitHub milestone of the epic, if that doesn't exist yet.
2. It creates the label `prd:<milestone>`, if that doesn't exist yet.
3. It opens the issue with that milestone and that label.
4. It writes the issue number beside the deliverable in the delivery plan.
