# PRD

## What the stage decides

This stage decides exactly what the product has to do. The PRD records the decision that the solution exploration produced. It describes what and why, but never how.

## Rules

There's no choice about these.

### Sources

Only use these sources:

- the approved problem definition
- the approved solution exploration
- the person's answers in this stage

Never add any of these on your own:

- requirements
- users
- success criteria
- non-goals
- research findings

When the PRD needs something that isn't in those sources, there are 2 cases:

- The concept is still right and only a detail is missing. Use a question for the detail.
- The concept itself is unclear or isn't supported by the research. The same applies when the review of the 4 risks is missing or the feasibility isn't settled. Tell the person to return to Solution exploration.

### Try what the product does today

A requirement that can't be true costs the person a return to this stage later. Find it before the person approves the PRD:

1. Run every existing command that a requirement or a criterion mentions. Compare what it prints with what the PRD expects.
2. Read the schema or the type of the data that a requirement mentions. A case that the schema forbids can't happen, so it doesn't need a requirement.
3. When something isn't as the sources describe it, use a question for it. Without a question left, put it under the open product questions along with what you saw.

### Content

- Every requirement and every success criterion must be observable. A person has to be able to see whether it's true.
- An architecture question stays a question. Never answer it in the PRD.
- A non-goal that's needed later has the path of its idea file beside it.

These don't belong in a PRD:

- market research notes
- architecture decisions or component designs
- implementation instructions
- delivery milestones or an order of work
- a breakdown into GitHub issues
- a verification strategy

### Terminology

- A term is defined once. The definition is in the PRD's terminology section or in `docs/architecture/domain-terminology/contextive/definitions.glossary.yml`.
- Use a term as it's defined there. Never write a second definition.
- When the PRD needs a term that isn't defined yet, define it in the terminology section first.
- Never invent a new word for something that already has one.
- Never use an umbrella term or project jargon when the plain words are clearer.

Bad:

```text
Teams with EventCatalog must currently import domains, services, events, and producer/consumer relationships manually, so authoritative spec facts cannot participate in one Workflow.
```

Good:

```text
Teams with EventCatalog must copy the domains, services, events, and producer and consumer relationships into the graph by hand.
```

## Guidelines

Use your judgement for these.

- Keep it short. A reader should be able to find the decision within a minute.
- Write a requirement for each promise that a user would notice if it were missing.
- Look for the requirement that everybody assumes although nobody has written it down.
- When a requirement can be read in 2 ways, add an example to it.
- When architecture or implementation detail creeps into a requirement, go back to what the user needs from it.

## What the questions must find out

The solution exploration already contains the concept. The questions are about what it leaves open:

- which users come first and what each of them has to be able to do
- which requirements are essential for this epic and which could wait
- what somebody would look at to decide that the epic succeeded
- which product details the exploration describes in 2 different ways or not at all

The 2 follow-ups go to the answers that would change a requirement or a success criterion. An answer such as "it should be fast" or "it should be easy" always needs a follow-up, because nobody can check it.

## The document

```markdown
# <the epic title>

## 1. Problem summary

<a short summary of the approved problem definition>

## 2. Product decision

<the selected concept from the approved solution exploration>

## 3. Terminology

- **<term>:** <the definition. Without new terms, write "There aren't any new terms.">

## 4. Users and use cases

- <user or role>: <use case>

## 5. Product requirements

- <an observable requirement>

## 6. Non-goals

- <what is excluded, the reason and the path of the idea file when it's needed later>

## 7. Success criteria

- <an observable criterion>

## 8. Open product questions

<the questions, or "There aren't any open product questions.">

## 9. Architecture questions

- <what the architecture has to answer before delivery can be planned>

## 10. Source traceability

- Problem definition: <the sections that were used>
- Solution exploration: <the sections that were used>
- Answers in this stage: <what they added>
```

When there aren't any architecture questions, write "There aren't any architecture questions beyond the normal architecture work."

## Check your draft

Correct the draft until all of these are true:

- It records the selected concept rather than discovering a new one.
- The problem summary can be traced to the approved problem definition.
- Every decision, requirement, non-goal or success criterion can be traced to the solution exploration or to an answer.
- The users and the use cases are explicit enough to design an architecture for.
- Every success criterion is observable.
- You ran every existing command that the PRD mentions. What it prints today fits the PRD.
- Every architecture question is still a question.
- There aren't any architecture decisions, milestones or task breakdowns in it.
- Every term is defined once and used the same way everywhere.
- Every non-goal that's needed later has the path of its idea file.
