export const DEMO_EPIC_SLUG = 'software-factory-ux'

/**
 * The PRD of the made-up epic. The comments in `demo-comment-threads.ts` quote it, so a passage
 * that changes here changes there too.
 */
export const DEMO_EPIC_PRD = `# PRD: Software Factory UX

The maintainer plans an epic, follows the agents and merges their work from one place.

## The problem

Planning happens in a chat, the tickets live on GitHub, and the agents work in a terminal. The maintainer has to remember which of them waits for an answer.

This costs the most when several epics move at the same time. A question from an agent can wait for hours, because nobody sees it.

## Who it is for

The maintainer of this repository is the only user. They plan in the morning, start a few tickets, and come back when something needs a decision.

They know the code well, and they read every document before they approve it.

## What the maintainer can do

- Plan an epic through seven stages, from the problem to the tickets on GitHub.
- Comment on a passage of a document and read the reply of the agent next to it.
- Start a ticket and follow the agents while they write the code.
- See everything that waits for a decision in one inbox.

## Planning an epic

Each stage ends with one document. The agent asks questions first, and it writes the draft when it has the answers.

The maintainer reads the draft, comments on it, and approves it. A stage can't be approved while a comment is open.

The maintainer can return to an approved stage. The stages after it then need a new approval.

## Comments

A comment belongs to a passage. It stays beside that passage while the document scrolls.

Resolved comments are hidden, and one click brings them back. When the agent changes a passage, the comment keeps the words that it was about.

## Implementing the tickets

Every ticket shows the step that it is in and the time that it took. A step that takes longer than usual is marked as slow.

When the agents have a question, the ticket stops and the question goes to the inbox.

The maintainer merges the pull request on GitHub. The factory never merges it.

## The inbox

The most urgent item comes first. Each item says what happened and opens the place where the maintainer can act.

The number in the top bar counts the items that wait for a decision.

## Out of scope

- Several people who plan the same epic at the same time.
- A view for a phone.
- Planning work for another repository.

## How we know that it works

The maintainer plans one real epic, creates its tickets and merges the first pull request without opening a terminal.

No question of an agent waits longer than a working day.`
