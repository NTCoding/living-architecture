# Problem definition

## What the stage decides

This stage decides which problem or opportunity the epic is about. Every later document is judged against it, so it has to be one focused problem in the person's own terms.

## Rules

There's no choice about these.

### Sources

Only use these sources:

- the epic's title and summary
- the person's answers
- a source that the person mentions

Don't read old PRDs, issues, docs or source code unless the person mentions one as a source. The same applies to the content of `project-memory/`. The only exception is the work on an idea file, when the person has put something out of scope. Never use what you read there as input for the problem.

When the person points at a source instead of answering, read only that source. Extract only the part that the question was about. Quote what you extracted in a follow-up so that the person can correct it.

Don't improve the person's idea with extra information. Only clarify or challenge what they wrote.

Never invent any of these:

- problem categories
- affected people
- impacts
- opportunities
- examples
- solution ideas
- context about the repository

### Content

The document describes one problem or opportunity. It must include:

1. the background or the current state
2. the people affected
3. where the problem occurs
4. when the problem occurs
5. the impact on those people
6. the impact on the project or the organisation

It must not include:

- a solution
- implementation details
- architecture decisions
- delivery milestones
- several unrelated problems

### Challenge checks

Apply these to every answer. A follow-up is the place to act on them.

- When the answer contains a solution, find out which problem the solution is meant to solve.
- When the answer contains several unrelated problems, invite the person to pick one for this epic.
- When the answer has more than one meaning, find out which one the person intends.
- When the answer contradicts an earlier one, invite the person to choose which is correct.
- When the answer reveals a risk or a missed opportunity, find out whether it belongs to this problem or to the exploration of solutions.

Never judge an answer. Don't write that it's too broad, vague, weak or incorrect. Use a neutral question instead.

Bad: "This needs tightening: it isn't clear who is affected."

Good: "When you say “the reviewers”, who does that include in practice? If nobody inside the team is affected, that's useful to know too."

## Guidelines

Use your judgement for these.

- Accept a broad group when the person confirms that it's the affected group. Only go into subgroups when the problem can't be understood without them.
- When the story mentions support, review, cleanup or workarounds, find out who does that work.
- Find out whether other groups are affected rather than telling the person to include them.
- Don't offer categories, such as "a process" or "a user journey", unless the person needs examples to answer.
- Find out about the impact on the project separately when the person only describes the pain of one user.
- Don't assume that a problem affects adoption, retention, revenue or support load. The person has to mention it.

## What the questions must find out

The epic's title and summary may already contain some of this. Spend the 4 questions on what is missing.

| What to find out | What helps |
| --- | --- |
| Who is affected, in the person's plain terms | Listen for the people around the situation, including the ones who clean up afterwards. |
| What the underlying problem or opportunity is, without a solution | Find out what isn't working, what is harder than it needs to be or what is being missed. |
| Where it occurs | Let the person describe the place in which they see it happen. |
| When it occurs | Look for the moment, the trigger or the handoff that makes it visible. |
| Why it matters to the people affected | Look for the pain or the cost. |
| Why it matters to the project or the organisation | Look for what it stops the project from doing. |

The 2 follow-ups act on the challenge checks first. When all the answers pass, use the follow-ups on the impact that was described the least.

## The document

```markdown
# <the epic title>

## Problem statement

<2 to 4 sentences that only use what the person confirmed>

## Who is affected

<the people, in the person's terms>

## What happens today

<the background and the current state>

## Where and when the problem occurs

<the place, then the moment or the trigger>

## Why the problem matters

<the impact on the people affected, then the impact on the project>

## Out of scope

<what the person excluded, one line each. Leave the section out when there isn't anything>

## Open questions

<what the person hasn't settled. Leave the section out when there isn't anything>
```

## Check your draft

Correct the draft until all of these are true:

- It describes one focused problem or opportunity.
- The people affected are described in the person's terms.
- A reader who wasn't in the interview understands the current state.
- It's clear where the problem occurs and when.
- The impact on people and the impact on the project are both there.
- There aren't any solutions, implementation details, architecture decisions or milestones in it.
- Every sentence can be traced back to the person's words or to a source they mentioned.
