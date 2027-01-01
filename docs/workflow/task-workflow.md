# Maintainer Workflow

This workflow is for members of the maintainer team. You plan the work in the Software Factory. Its agents also implement the tickets. You control all of it from one page.

## Start the factory

1. Run `pnpm factory:ui` from the root of the repository. It prints the address of the page.
2. Connect your agent. Start it in this repository and tell it to connect to the factory. The factory needs it for all the work that needs judgement.

The factory needs `gh` for the issues, so sign in with `gh auth login` before the first run.

## Plan the work

Each piece of work is an epic. Create it on the page, then go through its stages in this order:

1. Problem definition
2. Solution exploration
3. PRD
4. Architecture
5. Dogfooding
6. Delivery planning
7. Ticket creation

In stages 1 to 6 the agent interviews you before it writes the document. Comment on the document until it's right. The epic only goes to the next stage when you approve the document.

In the last stage the factory creates one GitHub issue for each deliverable. After that, put the plan on GitHub with the button on the page of the epic. The agents that implement a ticket read the plan from `main`, so merge that pull request before you start the first ticket.

## Implement a ticket

The page "In progress" shows the ticket to implement next. It also shows which tickets wait for another one. Start a ticket there.

The agents need you for these things:

- Approve the plan, or describe what has to change.
- Reply when an agent has a question.
- Approve the responses to the review feedback, or describe what has to change.

The factory opens the pull request but never merges it. That's always up to you.

## Finish the epic

Mark the epic as shipped on its page when all its tickets are merged. That closes the milestone on GitHub too.

## Where to find more

| Topic | Document |
| --- | --- |
| Every way to run the factory | [`tools/software-factory-v1/README.md`](../../tools/software-factory-v1/README.md) |
| The commands that implement a ticket or review a pull request | [`tools/dev-workflow-v3/README.md`](../../tools/dev-workflow-v3/README.md) |
| What your agent does | [`connect-to-factory`](../../tools/software-factory-v1/skills/connect-to-factory/SKILL.md) |
| How the factory is improved | [`docs/factory/factory-map.md`](../factory/factory-map.md) |

## A task that isn't part of an epic

Create the issue with this script. The factory shows it on the board like any other issue.

```bash
./scripts/create-non-milestone-task.sh --type <idea|bug|tech> <title> <references> <summary> <full-details> <acceptance-criteria>
```
