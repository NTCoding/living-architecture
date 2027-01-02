import type { PlanningDocumentType } from '@software-factory/planning-published-language'

const SOFTWARE_FACTORY_UX_PROBLEM_DEFINITION = `# Problem Definition: Software Factory UX

## Problem statement

A maintainer plans an epic in Markdown files, tracks it on GitHub and follows the agents in a terminal. Nobody can see in one place what an epic needs next.

## Who is affected

The maintainer who directs the agents. There is one person, and up to 4 epics at the same time.

## What happens today

- The maintainer opens 6 files to find out which stage an epic is in.
- An agent that has a question stops. The maintainer finds out hours later.
- A comment on a document is pasted into a chat by hand.

## Why the problem matters

Two epics stood still for a week in October because nobody saw the open question.

## Out of scope

- Teams with more than one maintainer.
- Phones and tablets.`

const SOFTWARE_FACTORY_UX_SOLUTION_EXPLORATION = `# Solution Exploration: Software Factory UX

## Existing solutions

- **Linear** shows the state of work well, but it can't show a document next to its comments.
- **Notion** is strong in comments and weak in Git. The documents have to stay in the repository.
- **GitHub Projects** knows the tickets, but not the planning stages before them.

## Candidate approaches

### Option A: a board on top of GitHub

Cheap to make. The planning documents stay out of sight, so the main problem remains.

### Option B: one local web app

It reads the documents from the repository, the tickets from GitHub and the runs from Mastra.

## Selected product concept

Option B. It is the only option that shows planning, tickets and agents together.

## Risky assumptions

- One person uses it on one computer, so it doesn't need accounts.
- Reading GitHub every few seconds stays within the rate limit.`

const SOFTWARE_FACTORY_UX_PRD = `# PRD: Software Factory UX

## 1. Problem summary

A maintainer plans an epic in Markdown files, tracks it on GitHub and follows the agents in a terminal. Nobody can see in one place what an epic needs next. In October, two epics stood still for a week because nobody saw an open question.

## 2. Product decision

One local web app shows the documents, the tickets and the agents of every epic. It reads the documents from the repository, the tickets from GitHub and the runs from Mastra.

## 3. Terminology

There aren't any new terms.

## 4. Users and use cases

- The maintainer sees which epic needs an answer.
- The maintainer comments on a sentence of a document, and the agent answers next to it.
- The maintainer starts a ticket and approves the plan before an agent writes code.

## 5. Product requirements

### Planning

- Every epic shows the stage that it's in and the documents of that stage.
- A comment stays next to its text, also when the text above it changes.
- An approved document can't be changed until the maintainer returns to its stage.

### Tickets

- Every ticket has a link to its issue on GitHub.
- A blocked ticket shows which ticket has to be finished first.

### Agents

- A question from an agent is in the inbox within 10 seconds.
- The page of a ticket shows what the agent is doing right now.
- The page of a failed ticket shows the error message.

## 6. Non-goals

- Accounts. One person uses the app on one computer.
- Phones and tablets. The maintainer works at a desk.
- Editing issues. GitHub already does that.

## 7. Success criteria

- The maintainer plans the next epic without opening a file or a terminal.
- No question from an agent stays open for more than a day.
- The maintainer opens the app and sees within 10 seconds which epic needs an answer.

## 8. Open product questions

Should a resolved comment stay visible next to the document, or only in its history?

## 9. Architecture questions

- How does an open page notice that a file has changed?
- How many requests to GitHub do 4 epics need in an hour?

## 10. Source traceability

- Problem definition: the problem statement, what happens today and what is out of scope.
- Solution exploration: option B and its risky assumptions.
- Answers in this stage: the 10 seconds for the inbox and the first success criterion.`

const ECLAIR_FILTERS_PROBLEM_DEFINITION = `# Problem Definition: Éclair Filters

## Problem statement

A graph with more than 200 components is unreadable in Éclair. People scroll and zoom until they give up.

## Who is affected

Developers who open the graph of a codebase with several subdomains.

## What happens today

The full graph opens at once. The search finds a component, but everything around it stays on the screen.

## Why the problem matters

4 of the 5 people who tried Éclair on their own codebase said that they couldn't find their own flow.`

const ECLAIR_FILTERS_SOLUTION_EXPLORATION = `# Solution Exploration: Éclair Filters

## Existing solutions

- **Structurizr** makes a separate view for each part. Somebody has to keep the views up to date.
- **Sourcegraph** filters with a query language. It's powerful, and new people don't use it.

## Candidate approaches

### Option A: filter by subdomain

One click on a subdomain hides the rest.

### Option B: follow one flow

One click on an entry point leaves only what it calls.

## Selected product concept

Both, in one bar above the graph. Most questions start with a subdomain and end with a flow.

## Risky assumptions

People know the names of their subdomains.`

const ECLAIR_FILTERS_PRD = `# PRD: Éclair Filters

## 1. Problem summary

Nobody can read a graph with more than 200 components.

## 2. Product decision

A filter bar above the graph offers subdomains and entry points. The address of the page contains the filter, so a colleague sees the same thing.

## 3. Product requirements

- Choosing a subdomain hides the components of every other subdomain.
- Choosing an entry point leaves the components that it reaches.
- Both filters work together.
- One click clears them.

## 4. Non-goals

- Saving a filter under a name.
- Changing the layout of the graph.

## 5. Success criteria

Somebody who doesn't know the codebase finds the flow of one endpoint within a minute.`

const CROSS_REPO_GRAPH_LINKING_PROBLEM_DEFINITION = `# Problem Definition: Cross-Repo Graph Linking

## Problem statement

A flow that continues in another repository stops at the border. The graph shows a call to an external system, although we own the code on the other side.

## Who is affected

Maintainers who own a flow that starts in one repository and ends in another.`

/** @riviere-role data-access-storage */
export function canonicalDocumentsOfEpicsInPlanning(): Readonly<
  Record<string, Partial<Readonly<Record<PlanningDocumentType, string>>>>
> {
  return {
    'cross-repo-graph-linking': {
      'problem-definition': CROSS_REPO_GRAPH_LINKING_PROBLEM_DEFINITION,
    },
    'software-factory-ux': {
      'problem-definition': SOFTWARE_FACTORY_UX_PROBLEM_DEFINITION,
      'solution-exploration': SOFTWARE_FACTORY_UX_SOLUTION_EXPLORATION,
      prd: SOFTWARE_FACTORY_UX_PRD,
    },
    'eclair-filters': {
      'problem-definition': ECLAIR_FILTERS_PROBLEM_DEFINITION,
      'solution-exploration': ECLAIR_FILTERS_SOLUTION_EXPLORATION,
      prd: ECLAIR_FILTERS_PRD,
    },
  }
}
