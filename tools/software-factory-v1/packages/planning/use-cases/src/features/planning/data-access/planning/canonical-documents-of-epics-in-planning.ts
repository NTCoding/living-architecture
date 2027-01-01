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

## 1. Overview

The Software Factory unifies collaborative planning documents, GitHub milestone delivery, and read-only Mastra execution telemetry in a single desktop workspace.

## 2. Product Decision

The Living Architecture Software Factory adopts **Living CAD — Navy Command Frame & X-Axis Ruler**: static precision drafting chrome paired with refractive frosted glass panels and connected flow-node topology.

The milestone tickets for this epic are grouped at stage 8, Planning complete.`

const SOFTWARE_FACTORY_UX_ARCHITECTURE = `# Technical Architecture: Software Factory UX

## Ownership and boundaries

- \`planning\` owns the stages, the documents and the comments.
- \`issue-tracking\` reads the tickets and the pull requests from GitHub.
- \`execution-telemetry\` reads the runs from \`.factory/mastra.db\`. It never writes to it.
- \`kanban-boards\` combines the three for the boards.

## Component design

\`\`\`text
web app
  └─ backend for the web app
       ├─ planning            → Markdown and YAML files
       ├─ issue-tracking      → the gh command
       └─ execution-telemetry → SQLite, read-only
\`\`\`

## Decisions

- The Markdown files are the source of truth. There is no second database.
- The page hears about a change through server-sent events, so nobody has to reload.`

const SOFTWARE_FACTORY_UX_DOGFOODING = `# Dogfooding Plan: Software Factory UX

## What dogfooding exists today

The planning files of this repository already have the format that the app reads.

## What new dogfooding to add

### Plan the next epic in the app

EP-16 goes through all 8 stages in the app. Nobody edits its files by hand.

### Answer an agent from the inbox

A run stops with a question. The maintainer answers it from the inbox, and the run continues.

## Blockers

There aren't any.`

const SOFTWARE_FACTORY_UX_DELIVERY = `# Delivery Plan: Software Factory UX

### M1: Flow-First Shell & Boards

#### D1.1: Living CAD shell, navy command bar, X-axis ruler, collapsible rails (#501)

- Issue: #501

#### D1.2: All Epics + 5/10-stage Planning Board backed by marker.yml (#502)

- Issue: #502

### M2: Collaborative PRD Editor & Mastra View

#### D2.1: Hybrid Markdown canvas + inline agent thread margin (#503)

- Issue: #503

#### D2.2: Read-only Mastra timing ruler + progressive-disclosure span drawer (#504)

- Issue: #504`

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
      architecture: SOFTWARE_FACTORY_UX_ARCHITECTURE,
      dogfooding: SOFTWARE_FACTORY_UX_DOGFOODING,
      delivery: SOFTWARE_FACTORY_UX_DELIVERY,
    },
    'eclair-filters': {
      'problem-definition': ECLAIR_FILTERS_PROBLEM_DEFINITION,
      'solution-exploration': ECLAIR_FILTERS_SOLUTION_EXPLORATION,
      prd: ECLAIR_FILTERS_PRD,
    },
  }
}
