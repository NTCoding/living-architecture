# Delivery planning

## What the stage decides

This stage decides how the approved product is delivered in slices of value. Each deliverable becomes one GitHub issue, which one implementer builds without the rest of the plan beside them. Milestones belong here and nowhere earlier.

## Rules

There's no choice about these.

### Sources

- Everything in the plan comes from the approved documents or from the person's answers.
- Never change a product requirement here. Never make a new architecture decision here.
- Never invent an API, a role, a loader, a repository or a service to make a deliverable sound complete. When the architecture doesn't describe something that an implementer needs, tell the person to return to Architecture.
- Never invent a testing strategy.
- Every deliverable in the section "What new dogfooding to add" of the dogfooding document is a deliverable of the plan. It keeps at least the same detail, including the files, the scripts or the README changes.

### Milestones

- A milestone is an outcome that somebody can review. "Backend work" is a bucket of tasks rather than a milestone.
- Number the milestones from M1 in the order in which they'll be finished.
- When the person described the milestones they want, use exactly those.

### Deliverables

- A user, a reviewer, a maintainer or a CI job can inspect the result of every deliverable.
- "Implement the backend" or "wire up the page" isn't a deliverable. Describe the value that somebody sees afterwards.
- Number the deliverables inside their milestone, such as D1.1 and D1.2. Never use a code twice.
- When 2 deliverables would be risky to build apart, make them one deliverable or build them one after the other.
- Never write an issue number. The factory adds it when it creates the issue.

### Titles

A title describes the concrete thing that changes. Don't hide an open decision behind a vague word. These titles are only acceptable when they also describe the object, the behaviour or the state that changes:

- preserve the boundary
- support the model
- enable materialisation
- align with the architecture
- make reusable
- prepare for workflows

### Acceptance criteria

The first criterion proves that the title is true:

- For the title "Retire ExtractionProject", it's "`ExtractionProject` no longer exists".
- For the title "Introduce RiviereProject", it's "`RiviereProject` exists as the approved aggregate".
- For the title "Migrate the extract commands", it describes the old path that's no longer used. It also describes the new path.

Then add these when they apply:

1. **Continuity:** the behaviour that must still work afterwards.
2. **Architecture:** the components, roles or boundaries that the architecture requires.
3. **Forbidden solutions:** the designs or shortcuts that the architecture rejected.

An architecture criterion supports the outcome. It never replaces it.

Every criterion has 2 parts:

- **Rule:** one behaviour. It doesn't contain any values or file contents.
- **Example:** one case in Gherkin. `Given` is the situation before, `When` is the action and `Then` is the result. Use real values and the full content of each file that matters.

The factory reads every line that starts with a dash as a new criterion. Never start a line inside an example with a dash. Write a YAML list in the form `[a, b]` instead.

Write each criterion in the third person. The factory refuses a criterion that contains the words I, we, us, my or our. It also refuses one that repeats an answer of the person word for word.

### Verification

- Describe how somebody checks the deliverable, based on the approved documents or the person's answers.
- Write a command exactly as it's typed. Only use a command that exists in the repository or that a deliverable creates.

### Dependencies

The page reads the bullets under `- Dependencies:` to decide which ticket can be started. An incorrect bullet either blocks a ticket or starts it too early.

- Each bullet starts with the code of a deliverable that has to be finished first, such as `D1.2`. The reason follows after the code.
- When a deliverable doesn't have to wait for anything, the only bullet is `None`.
- When 2 deliverables change the same code, the later one depends on the earlier one. Otherwise 2 people would change the same files at the same time.
- A deliverable never depends on itself. Never create a circle of dependencies.
- Something outside the plan isn't a dependency. Write it under the open blockers.

## Guidelines

Use your judgement for these.

- Put the deliverable that removes the most uncertainty first.
- Keep the plan serial when splitting it creates more risk than value.
- Aim for a deliverable that can be reviewed in one sitting. A single milestone is fine for a small epic.
- Look for shared assumptions between deliverables. They're a sign of a hidden dependency.
- Add an example for the failure as well when a user could run into it.

## What the questions must find out

The approved documents already contain the scope. The person decides how it's delivered:

- which result they want to see first and what they'd do with it
- whether the work should be one serial track, a few milestones or several deliverables at the same time
- which part of the work is the riskiest to split or to delay
- how they'll check that a deliverable is done, including any command or review they rely on

The 2 follow-ups go to an order that isn't clear or to a result that nobody could check yet.

## The document

The factory reads the headings and the labels of the plan. Copy them exactly:

````markdown
# <the epic title>

## 1. Delivery summary

<how the approved product and architecture are sliced, in a few sentences>

## 2. Milestones and deliverables

### M1: <an outcome that somebody can review>

#### D1.1: <the concrete thing that changes>

- Value: <what somebody can do or see afterwards>
- Acceptance criteria:
  - **Rule:** <one behaviour, without values>

    **Example:** <the case in a few words>

    Given <the situation before>

    When <the action>

    Then <the result>
- Verification:
  - <the exact command, or what somebody checks>
- Dependencies:
  - None
- Out of scope:
  - <what is excluded, or "None". Add the path of the idea file when it's needed later>
- Source refs:
  - PRD: <sections>
  - Architecture: <sections>
  - Dogfooding: <sections, when the deliverable comes from the dogfooding>

#### D1.2: <the concrete thing that changes>

- Dependencies:
  - D1.1, because <the reason>

<the other labels, in the same order as above>

### M2: <an outcome that somebody can review>

## 3. Order of work

<what comes first, what can be built at the same time and where people could get in each other's way>

## 4. Open blockers

<the blockers, or "There aren't any open blockers.">
````

This is a complete criterion:

````markdown
- Acceptance criteria:
  - **Rule:** A record without a mapping fails the stage when `allow-unmapped` is `false`.

    **Example:** `OrdersService` doesn't have a mapping.

    Given the EventCatalog source `specs/eventcatalog`

    ```json
    {
      "domains": [],
      "services": [
        { "id": "OrdersService", "name": "Orders", "produces": [], "consumes": [] }
      ],
      "events": []
    }
    ```

    And the configuration file `specs/eventcatalog-import.yaml`

    ```yaml
    source: ./eventcatalog
    mappings: ./eventcatalog-mappings.yaml
    allow-unmapped: false
    ```

    And the configuration file `specs/eventcatalog-mappings.yaml`

    ```yaml
    services: {}
    events: {}
    ```

    When running the `eventcatalog-import` stage of the workflow

    Then the stage fails with

    ```text
    Unmapped EventCatalog records: service 'OrdersService'
    ```

    And `.riviere/ecommerce-architecture.json` is unchanged.
````

## Check your draft

Correct the draft until all of these are true:

- Every title describes the concrete thing that changes.
- The first criterion of each deliverable proves its title.
- Every criterion has a rule and an example that somebody could check.
- Architecture constraints support the outcome instead of being the outcome.
- The designs that the architecture rejected appear as forbidden solutions where they matter.
- Every dogfooding deliverable is there in at least the same detail.
- Every deliverable has its value and its source refs. Somebody can verify each of them.
- Every deliverable has a dependency bullet that starts with a code, or `None`.
- Deliverables that change the same code depend on each other.
- An implementer could build each deliverable from its text and the approved documents.
- Every item that's out of scope but needed later has an idea file.
