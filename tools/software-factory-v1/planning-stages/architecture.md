# Architecture

## What the stage decides

This stage decides how the approved product is built. By the end, these things are decided:

1. whether the product is still feasible once you look at the code
2. which app, package or module owns each responsibility
3. which components are needed and what each of them does
4. which decisions the delivery plan has to pass on to the implementers

Somebody who implements a deliverable must never have to make a major design decision. Every one of those is made here.

## Rules

There's no choice about these.

### Feasibility comes first

Check the feasibility assumptions of the solution exploration against the code before you design anything. The conclusion is one of these:

- The product is feasible as approved. Continue with the architecture.
- The concept has to change. Tell the person to return to Solution exploration.
- The concept is right but a requirement, a non-goal or a success criterion has to change. Tell the person to return to PRD.

Going back isn't a failure. Never design around a PRD that you know is flawed. Never change the scope of the product in the architecture.

### What to read before the questions

- `docs/architecture/overview.md`
- every decision record in `docs/architecture/adr/`
- `docs/architecture/ddd/domain-guide.md`, which is a map of the current domain model
- the code and the tests of every component that may change
- `.riviere/role-selection-guide.md`, followed by the other role files below
- the architecture memories that apply

### Architecture memory

1. Read `project-memory/architecture/AGENTS.md`, then `project-memory/architecture/README.md`.
2. Work out which system areas and which architecture concepts the epic involves.
3. Search `project-memory/architecture/memories/` for memories about those areas or concepts. Include the memories about the area `global`.
4. Use them as advice. They never overrule an approved document, a decision record, a role definition or a convention.
5. When a memory seems relevant but you aren't sure that it fits, find out from the person before you rely on it.

When you discover a lesson that future architects should know, write the proposed memory into the section "Architecture memories worth saving". Include the front matter and the full text. Save the file only after the person has approved that text in a comment.

### Ownership

- For each major responsibility, compare the places that could own it. The options go into the table of the document.
- When there's only one valid place, explain why the other obvious places don't fit.
- You may recommend an option, but the person decides.

### Component design options

When the epic adds or changes components, there are always exactly 3 options. You coordinate the work, but you never design an option yourself. When the epic doesn't touch any component, write that in the document along with the reason.

Do this between the answers to the opening round and the follow-ups:

1. Write one design brief. The list of what belongs in it is below.
2. Start 3 fresh subagents at the same time from `tools/software-factory-v1/agents/component-design-architect.md`. Give each of them the same brief and a different file to write: `.factory/component-designs/<epic folder>/option-<n>.md`. The epic folder is the folder that contains the epic's documents.
3. Never tell a subagent about the other options. They have to be independent, or the later ones only copy the first.
4. Compare the 3 options yourself before anybody reviews them. Options that have the same components with the same responsibilities count as one option.
5. When 2 options count as one, send the later one back. Tell its subagent which way of splitting the work is already taken. That's the only thing it may learn about another option.
6. Start a fresh subagent for each option from `tools/software-factory-v1/agents/component-design-review.md` to review it.
7. When the review fails, send its findings back to the subagent that wrote the option. Then have it reviewed again.
8. Stop after 2 reviews of an option. Write the findings that are left at the end of the option's file. A design has to be solid rather than perfect.

When one review finds a gap that the other options have too, send that finding to the subagents of those options as well.

The brief contains:

- the paths of the approved documents
- the person's decision about ownership
- the memories and the decision records that apply
- the constraints that the person or an approved document sets
- the rules about state below, when the epic loads or saves state

Never add a constraint to steer the design towards your favourite.

Your tools may not list those 2 agents. Start a general subagent in that case and tell it to follow the file. If you can't start subagents at all, use a follow-up question to tell the person. They can connect an agent that can.

### The person's choice

- The first follow-up describes the 3 options in one short phrase each. It recommends one with a reason.
- That question comes with the 3 designs as its documents, so that the person can read them on the page. The title of a document is the heading of its option.
- The document contains the design that the person chose, copied from its file. Keep the code stress test. Only change what the person's answer requires.
- The other 2 options go under "Rejected options". List the components of each one, then describe the difference in 2 or 3 sentences. The person can still change their mind in a comment, so they have to be able to compare the options on the page.

### Decisions that only the person can make

- a new aggregate
- a new role
- a component that doesn't fit any canonical role configuration
- a role that would break a rule about locations or dependencies
- a split of tangled responsibilities that changes the design

Use the second follow-up when one of these comes up. Describe the thing in plain words. An aggregate is described by these:

- the rules it protects
- the state it owns
- its operations

Anything that's still undecided goes into the section "Decisions for you" at the top of the document. Never write that the person approved something that they didn't approve.

### Loading and saving state

These rules apply when a design loads, rebuilds, migrates or replaces application state. A command normally works like this:

```text
command-use-case
  -> aggregate-repository loads the aggregate
  -> the aggregate owns the loaded state and the behaviour
  -> a method of the aggregate performs the domain behaviour
```

A repository only loads an aggregate. Any other mechanism is a decision for the person. Describe where it would be and which role it would have. Then describe the trade-off. Explain why the normal pattern doesn't apply.

The design must answer all of these:

- Which state is loaded and which aggregate owns it afterwards?
- Which repository loads that aggregate?
- Which method loads it and what does the exact call look like?
- What are the inputs of that call and where do they come from?
- What does the call return and where does each field come from?
- Which external clients does the repository use to read files, databases or APIs?
- Which component calls the repository and which components must never call it?
- Which existing load paths are replaced?
- What does one representative use case look like before and after the change?

Phrases like "materialise the state", "load the stage" or "wire up the service" don't answer any of them. A design that replaces a repository, an aggregate or a loader must describe the replacement. If the replacement isn't known, the design isn't finished.

### Roles

Every new or changed declaration in an enforced package needs a role. That applies to a class, a function, an interface or a type alias. Read these files first:

- `.riviere/role-selection-guide.md`
- `.riviere/role-enforcement.config.ts`, then the file in `.riviere/configurations/` for the kind of package that changes. That file contains the allowed locations.
- `.riviere/roles.ts`
- `.riviere/role-definitions/index.md`, then the definition of each role you consider
- `.riviere/canonical-role-configurations.md`

Then work out the role of each element:

1. Find out at what point of the flow the code is used.
2. Find out what its result is used for immediately afterwards.
3. Find out whether it really talks to an external system or only helps another component to decide how.
4. Identify the package and the location, then check which roles are allowed there.
5. Filter those roles by the kind of declaration.
6. Compare the contracts in the role definitions, then choose the role that fits.
7. Check whether the design follows a canonical role configuration.

Never force an element into the closest role. An element that doesn't fit usually means that a concept is missing, often an aggregate repository. When you can't tell an aggregate from a query model, the person decides.

### Tangled responsibilities

These are signs that a component does too much or doesn't belong where it is:

- The same element mixes several of these: input handling, orchestration, domain logic, persistence, external access or presentation.
- A component would need 2 unrelated roles.
- A domain element only exists to map results for a consumer, such as CLI output.
- A command use case writes through a query model.
- A write is modelled with read-side components instead of an aggregate and its repository.
- A use case depends on another use case, or a repository depends on another repository.
- An entrypoint imports persistence directly.
- Domain code imports infrastructure or an external library.

Split the component, move the behaviour or move the component. When the owner itself doesn't fit, go back to the decision about ownership.

### Terms and samples

- Use a term as the PRD or `docs/architecture/domain-terminology/contextive/definitions.glossary.yml` defines it. Never write a second definition or a second word for the same thing.
- When you need a term that isn't defined, define it once under "Task generation consequences". A deliverable then adds it to the glossary.
- Introduce each sample of code or configuration with a sentence about the file. Describe who writes the file and where it is. Mention whether the sample is the whole file or a part of it.
- Copy a sample from the source as it is. Never shorten it.

Bad:

```yaml
# eventcatalog-import.yaml
source: ./eventcatalog
mappings: ./eventcatalog-mappings.yaml
allow-unmapped: false
```

Good:

> This is the whole of `specs/eventcatalog-import.yaml`, a file that the customer writes in their own repository. The `eventcatalog-import` stage of `riviere-workflow.yaml` points at it.

Then the sample follows.

## Guidelines

Use your judgement for these.

### Good options

Options are usually different in one of these ways:

- the number of components, from one script to a component for each small responsibility
- the size of the components
- changing existing code or adding new code
- the dependencies they introduce
- the balance between coupling and cohesion
- the amount of domain-driven design

### Naming a component

- It should be clear from the word what the thing is and does. `async-file-reader` and `tax-calculator` are clear. `data-manager` and `orders-service` aren't, because anything could be in them.
- Use the words of the domain. Try the pattern `[Domain Object][Business Action][Role Noun]` first, as in `InvoicePaymentCollector`.
- Avoid words like `util`, `helper`, `manager` or `service` unless the business uses them.
- Split a component before it grows past 400 lines, which is the limit of the lint rules.

### How much to write

- Write more about the decisions that are expensive to change later.
- Point out what must stay true in every deliverable. The dogfooding and the delivery plan both depend on it.

## What the questions must find out

You've read the code before you write the opening round, so the person only has to decide. The 4 opening questions:

- who should own the main responsibility. Describe the realistic places in one short phrase each and recommend one
- whether anything in the code changes the product. Use this one when the feasibility check found a problem
- which quality matters most when 2 of them conflict, such as a small change or a clean model
- which part of the system must stay as it is, or which direction the person already has in mind

Between the rounds, produce the 3 options. The 2 follow-ups:

- the choice between the 3 options
- the most important decision that only the person can make. If there isn't one, use it for the biggest technical risk

## The document

```markdown
# <the epic title>

## Decisions for you

<what the person decides by approving this document, such as a new aggregate. Leave the section out when there isn't anything>

## 1. Product feasibility check

<the technical problems that are being solved, the conclusion and whether the PRD is still right>

## 2. Ownership and boundaries

| Responsibility | Option | Owner | What changes there | Trade-off | Decision |
| --- | --- | --- | --- | --- | --- |
| <responsibility> | A | `<app, package or module>` | <change> | <trade-off> | <chosen or rejected, with the reason> |

## 3. Component design

<the design that the person chose>

### Roles and locations

| Element | Kind | Role | Location | Change | Confidence | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `LoadEventCatalogSource` | interface | `domain-port` | extract domain-model, `domain/ports/` | new | High | <why this role> |

Pattern: <the canonical role configuration, or "None" with the reason>

### Tangled responsibilities

<the findings and how the design solves them, or "There aren't any tangled responsibilities.">

### Rejected options

- <the option, its components, what was different about it and why it was rejected>

## 4. Feasibility confirmations

<what you confirmed in the code, with the files, and the technical risks that are left>

## 5. Product impact notes

<"The architecture doesn't change the product.", or what has to change and which stage to return to>

## 6. Task generation consequences

- <each decision that an implementer needs, such as a replacement, a load call, a role or a location>
- <what must stay true in every deliverable>
- <the designs that are forbidden and the reason>

<the code before and after the change, when the epic replaces or refactors something>

## Architecture memories worth saving

<the proposed memory with its front matter. Leave the section out when there isn't one>
```

The value in the column `Change` is always one of these: `new`, `changed`, `removed` or `unchanged`.

## Check your draft

Correct the draft until all of these are true:

- It describes the real technical problems and confirms or corrects the feasibility assumptions.
- Every major decision has explicit options with one choice. There's a reason for each rejection.
- Every choice was made by the person or is listed under "Decisions for you".
- The product impact is explicit, even when there isn't any.
- It doesn't change the scope of the product.
- The relevant architecture memories were considered. Every doubt about one was put to the person.
- Every design that touches state answers all the questions about loading and saving.
- Every replacement of a repository, an aggregate or a loader describes what replaces it.
- Every element in an enforced package has a real role in an allowed location. Its change is filled in too.
- The consequences for the tasks contain every decision that an implementer would otherwise have to make.
