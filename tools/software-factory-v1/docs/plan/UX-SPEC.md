# Software Factory v1 UX Specification

What each page of the Software Factory is for and what's on it.

[`living-cad-prototype.html`](./living-cad-prototype.html) is the first prototype. The pages kept its structure, but not its look. Its ruler and its grid are gone, because they made the pages harder to read. The frosted glass is gone for the same reason.

## 1. Visual identity

The factory uses Living CAD instead of the legacy `docs/brand/` themes. [`DESIGN-SYSTEM.md`](../../apps/web/src/design-system/DESIGN-SYSTEM.md) has the rules for colours and text, plus the list of primitives.

These principles come first:

- **Nothing is there for decoration**: every element on a page tells the person something.
- **Motion only means something is happening**: a working indicator moves while the agent works, so a busy page can't be mistaken for a stuck one.
- **Text is easy to read**: nothing is smaller than `13px` or written in capitals.
- **Plain words**: a page never shows an internal identifier, such as the one of a step.
- **Desktop only**: the pages support `1440×900` and `1280×800`.

## 2. Navigation

The factory is made for a single person who directs AI agents. It has no teams, assignees or permissions.

The bar at the top shows if the planning agent is connected. The button for the inbox is on the right, next to the number of items that wait.

The person can hide the menu on the left. It lists these pages:

- `All epics`
- `Planning`
- `In progress`
- `Shipped`

## 3. The pages

### All epics

This is the first page. It has 3 columns:

- `Planning`
- `Backlog`
- `In progress`

A card shows the title and the summary of an epic. Under them, a bar shows how far the epic is: its planning stage, or its merged tickets. The card also shows when the epic waits for the person.

A finished epic leaves this page. It moves to `Shipped`.

### Planning

This page shows every epic that's being planned, by stage. The person can switch between 2 views:

- `Grouped` has 5 columns, which each cover related stages.
- `All stages` has a column for each stage with work to do.

### The page of an epic

The stages are on the left. The document of the stage is in the middle, next to its comments.

- A stage starts with questions. The person answers them, then the agent writes the document.
- The person can edit the document. It's saved as a Markdown file in the repository.
- The person selects a passage to comment on it. The comment appears next to that passage, where the agent replies.
- When the text around a comment changes, the comment keeps the passage it was about.
- `Approve` moves the epic to the next stage.
- The stage `Ticket creation` lists the GitHub tickets of each milestone.

### In progress

This page shows every ticket as a board or as a list. The columns of the board follow the work, from a ticket that hasn't started to one that waits for the person's review.

The person starts a ticket here. The page of a ticket shows what the person has to do next, such as answering a question of the agents. It also shows these things:

- how long each step took
- the verdict of each reviewer
- the tokens that the agents used
- the conversation of the agents, which opens on request

### Shipped

This page lists the finished epics with their merged tickets. Each row opens the planning documents of its epic.

### Inbox

This page lists everything that waits for the person, such as a document to approve or a pull request to review. The person can show a single kind of item.

## 4. Not in version 1

- **Ideas**: collecting and sorting the ideas in `project-memory/ideas/`.
- **Factory map**: a live map of how the repository and the factory work.
- **Continuous improvement**: how the feedback on the factory and its slow steps leads to better rules.
- **Competitor research**: a comparison with similar tools.
