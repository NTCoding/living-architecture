# Dogfooding

## What the stage decides

This stage decides how we use the new functionality ourselves before a customer does. We need a high level of confidence that the product meets the needs of our users. We also want to understand what it's like to use the tool from their perspective.

Mistakes here are expensive. A gap means that customers receive a broken product without anybody on our side noticing. Leave no stone unturned.

## Rules

There's no choice about these.

### The demo application

The dogfooding source is `ecommerce-demo-app`. It's in the folder `../ecommerce-demo-app` beside the repository. It's also on GitHub at <https://github.com/ntcoding/ecommerce-demo-app>.

- Read its `README.md` first. Then read the parts of the application that the README points at.
- It's a demo for users and customers rather than a set of fixtures. It shows supported capabilities through a realistic journey that somebody can run.
- Every dogfooding deliverable must use the capability through the product. Source files, mappings, fixtures or tooling are evidence for that journey. They aren't the outcome for the customer.
- When the product doesn't support a capability yet, describe the work as preparation. Never claim that preparation demonstrates the capability. The demo has to wait until the product can run the journey.
- Every change to the demo application updates its README. List the README change as a part of the deliverable.
- When you can't find the folder, read the application on GitHub. When that fails too, it's a blocker.

### Coverage

- List all the functionality that the PRD or the architecture adds or changes. Each item refers to the section it comes from.
- Every item in that list has a dogfooding deliverable that uses it, or a reason why it can't have one.

### The description of a deliverable

Write these before anything else:

1. the high-level purpose of the change to the demo
2. the supported capability and the journey that uses it
3. why that journey matters to a user or a customer

High-level doesn't mean abstract. Describe the capability and what the user does with it. Then describe the result they see.

Never use an undefined reference such as “the Workflow”, “the demo”, “the customer journey”, “the result”, “all capabilities”, or “everything”. Use the file, the command, the stage or the output instead, or link to the source that defines it.

Bad: "Update the Workflow so that the demo covers everything."

Good: "Add the stage `eventcatalog-import` to `riviere-workflow.yaml`, so that `riviere extract` includes the services from EventCatalog."

A list of files isn't a dogfooding solution. Write the files only after the purpose is clear.

### The specification

- It has to be so detailed that an engineer can't misunderstand it. Too much detail is better than too little.
- When a deliverable creates a file, write the full file. Include its path in the demo application. That applies to a configuration, a lint rule, a script or a GitHub workflow.
- Explain how the change fits beside what is already there. It has to work with the application as it is today.
- This is a specification that somebody can implement rather than a wish list.

### Blockers

When something is unclear, underspecified or missing, write it down as a blocker. Never work around a problem. A workaround only leads to a worse solution, so the problem comes back.

When the blocker comes from the PRD or the architecture, tell the person which stage to return to.

## Guidelines

Use your judgement for these.

New functionality is often one of these:

- a new or improved CLI command
- a new use case or user journey
- a new or improved page
- better observability
- a new option for an existing capability

Ways to dogfood it:

- a CI job that runs `riviere` and fails the build when the result is incorrect
- a pre-commit hook that stops a commit when `riviere` produces the incorrect result
- unit tests
- lint rules
- a script
- a tool for exploring the output

Don't limit yourself to these lists. Look for new ways to use the product as well. When `ecommerce-demo-app` isn't the right place, propose something else. Explain why it serves our users better.

## What the questions must find out

Read the approved documents and the demo application before you write the questions. The person knows things that aren't in them:

- which part of the new functionality would hurt a customer most if it were incorrect
- what a customer would actually do with it on a normal day
- which existing checks in the demo application the person trusts and which ones they don't
- what the person would want to see with their own eyes before they ship

The 2 follow-ups go to a journey that's still vague or to a blocker that only the person can remove.

## The document

Use exactly these 4 sections:

```markdown
# <the epic title>

## 1. New functionality added in this PRD to verify

<a short summary of the changes>

1. <the change, such as: the new command `riviere parallel` runs several steps at the same time>. Reference: <PRD or architecture, with the section>

## 2. What dogfooding exists today

<how `ecommerce-demo-app` validates the product today>

- <what is relevant to the changes in this epic>

## 3. What new dogfooding to add

### <the outcome of the deliverable>

- Purpose: <the high-level purpose>
- Capability and journey: <what the user does and what they see>
- Why it matters: <the reason for a user or a customer>
- Verifies: <the numbers of the changes in section 1>

<the files with their full content and their location, then how they fit beside what is there>

## 4. Blockers

<the blockers, or "There aren't any blockers.">
```

The headings are part of the contract. The delivery plan refers to "What new dogfooding to add".

## Check your draft

Correct the draft until all of these are true:

- Every new or changed capability from the PRD and the architecture is in the first section.
- Every one of them has a deliverable or a reason why it can't have one.
- Every deliverable starts with its purpose. The journey and the reason it matters come straight after that.
- An engineer could implement each deliverable without a question.
- Every file that's created is there in full, including its location.
- The README change is part of every deliverable that changes the demo application.
- There aren't any undefined references.
- Preparation is described as preparation.
- Every open problem is under the blockers.
