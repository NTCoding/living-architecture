# Solution exploration

## What the stage decides

This stage decides which product concept solves the approved problem. The product is discovered here. The PRD only records the decision afterwards.

## Rules

There's no choice about these.

### Sources

Only use these sources:

- the approved problem definition
- the person's answers
- a source or a research direction that the person approved in an answer
- your own research inside that direction, when you can link to the page or the file

Never invent any of these:

- what the market needs or does
- what a competitor or an open-source project can do
- whether something is technically feasible
- how users behave
- business constraints

An approach that you came up with is a hypothesis. Describe it as an option rather than as something that's known.

### Research

- When the person has approved a direction for the research, research it before you write the follow-ups. The approaches in the follow-ups have to come from what you found.
- When the person writes that external research isn't relevant, record their reason. Without their reason, the research is mandatory.
- When you write down a finding, include the link to the source. The person can only judge a finding that they can open.
- When the evidence is weak or old, write that beside the finding.
- Don't search the whole repository for earlier work unless the person approved internal sources.

### Approaches

- Describe at least 2 approaches, unless the person confirmed that only one is viable.
- You may recommend an approach, but the person chooses.
- Never write that an approach is selected before the person has chosen it. Write "Proposed" in the section about the selected concept and put the choice under the open questions.

### The 4 risks

Review the concept against Marty Cagan's 4 big risks (<https://www.svpg.com/four-big-risks/>):

1. **Value:** will users choose to use it?
2. **Usability:** can users work out how to use it?
3. **Feasibility:** can engineers build it in the time that's available? They also need to have the skills or the technology for it.
4. **Business viability:** does it work for the wider project? Think of legal, operational, strategic or business constraints.

Write these 4 things for each risk:

- the confidence, which is High, Medium or Low
- the evidence
- the concern that's left
- the next step

When the feasibility is low or unknown, the PRD can't be written yet. Refine the concept, or write down exactly what has to be found out first. Put it at the top of the open questions so that the person sees it before they approve.

### What belongs to a later stage

- Don't write requirements for the PRD.
- Don't decide the architecture. Feasibility only needs enough depth to know that the concept can be built.
- Don't plan milestones.

## Guidelines

Use your judgement for these.

- Offer examples of where to look so that the person doesn't face a blank canvas. Comparable products and open-source tools are good ones. So are established product patterns or frameworks.
- Make the approaches really different from each other. An approach that nobody would choose is only there to fill the list.
- Look for the assumption that would make the whole concept fail. It's usually worth a question.
- Think through the edge cases at the level of the product, such as what the user sees when there isn't any data.
- Spend most of the research on the risk with the lowest confidence.

## What the questions must find out

The 4 opening questions:

- what a good outcome looks like. The answer also shows whether the approved problem is still the right starting point
- where to look for existing solutions, including any product or source the person already knows
- which constraints and exclusions already apply
- which journey matters most, or which failure in it would hurt the user most

Then research the direction that the person approved. The 2 follow-ups:

- The first one describes the approaches in one short phrase each. It recommends one with a reason, but it leaves the choice to the person.
- The second one is about whatever threatens the concept most. That's usually an unhappy path, a risk with low confidence or an exclusion with an unclear need.

## The document

```markdown
# <the epic title>

## Problem anchor

<the approved problem in 2 or 3 sentences>

## Research scope and sources

<the direction that the person approved, or their reason to skip the research>

| Source | Type | Why it's included | Finding |
| --- | --- | --- | --- |
| <name and link> | <market, open source, framework, internal or other> | <reason> | <finding> |

## Existing solutions

<what each one does, what fits the problem, what doesn't and which risk it reveals>

## Candidate approaches

### Option A: <name>

- Concept: <in plain language>
- Who it helps: <the people>
- What changes for them: <the change>
- What it borrows or avoids: <the source and the finding>
- Trade-off: <the trade-off>
- Risk: <the most obvious risk>

### Option B: <name>

<the same list>

## Selected product concept

<the concept, why it fits the problem and who chose it>

## Product paths

### Happy path

<step by step, as the user experiences it>

### Unhappy paths and edge cases

- <condition>: <what the product does>

## No-gos and exclusions

- <the excluded scenario, the reason and the path of the idea file when it's needed later>

## Risk review

| Risk | Confidence | Evidence | Open concern | Next step |
| --- | --- | --- | --- | --- |
| Value | <High, Medium or Low> | <evidence> | <concern> | <next step> |
| Usability | <High, Medium or Low> | <evidence> | <concern> | <next step> |
| Feasibility | <High, Medium or Low> | <evidence> | <concern> | <next step> |
| Business viability | <High, Medium or Low> | <evidence> | <concern> | <next step> |

## Risky assumptions

- <the assumption and what fails if it's wrong>

## Rejected options

- <the option and the reason>

## Open discovery questions

<the questions, or "There aren't any open discovery questions.">
```

## Check your draft

Correct the draft until all of these are true:

- The problem anchor matches the approved problem definition.
- Every finding has a link, or the person's reason for skipping the research is written down.
- There are at least 2 approaches, unless the person confirmed that only one is viable.
- The selected concept is the one that the person chose.
- The happy path is described. So is every unhappy path that the user can run into.
- Every exclusion has been sorted into needed later or not needed.
- All 4 risks have a confidence and the evidence for it.
- A feasibility problem that blocks the PRD is at the top of the open questions.
- There aren't any architecture decisions or milestones in it.
