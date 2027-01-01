import { describe, expect, it } from 'vitest'
import {
  StageAcceptanceLineIsFirstPerson,
  StageDeliveryPlanIsTheAnswers,
  StageDraftCitesMissingPath,
  StageDraftIsTheAnswers,
  UnreadableStageDeliveryPlan,
  UnreadableStageDraft,
} from './stage-draft-acceptance'
import { modelStageWriting } from './model-stage-writing'
import {
  DELIVERY_PLAN,
  FOUR_ANSWERS_SENT,
  PROBLEM_DRAFT,
  REPOSITORY_PATHS,
  answeringDocumentWith,
  deliveryPlanBriefing,
  problemDefinitionDraftBriefing,
  writingWith,
} from './stage-draft-fixtures'
import { stageDraftPrompt, StageWithoutRules } from './stage-prompts'

const DRAFTED_STAGES = [
  { stage: 'delivery-planning', briefing: deliveryPlanBriefing(), markdown: DELIVERY_PLAN },
  {
    stage: 'problem-definition',
    briefing: problemDefinitionDraftBriefing(),
    markdown: PROBLEM_DRAFT,
  },
]

const CITED_RECORD_THAT_IS_MISSING = 'project-memory/ideas/design-stage-waiting-visibility/'

function draftThatCitesAMissingRecord(): Promise<string> {
  const markdown = [
    '# A board nobody can read',
    '',
    '## Deferred work',
    '',
    `Deferred work is recorded at \`${CITED_RECORD_THAT_IS_MISSING}\` and none of it lands in this epic.`,
    '',
  ].join('\n')
  return writingWith(markdown, {
    pathExists: (repositoryPath) => repositoryPath !== CITED_RECORD_THAT_IS_MISSING,
    markdownAt: () => undefined,
  }).stageDraft(problemDefinitionDraftBriefing())
}

function planWithMilestone(input: {
  readonly milestone: string
  readonly acceptanceLine: string
}): string {
  return [
    '# A board nobody can read',
    '',
    `### M1: ${input.milestone}`,
    '',
    '#### D1.1: Read the waiting state',
    '',
    '- Acceptance criteria:',
    `  - ${input.acceptanceLine}`,
    '',
  ].join('\n')
}

const FIRST_PERSON_PLAN = planWithMilestone({
  milestone: 'The waiting state on the epic',
  acceptanceLine: 'Do not plan on two of us every morning.',
})

const PLANS_THAT_COPY_AN_ANSWER = [
  {
    part: 'acceptance line',
    plan: planWithMilestone({
      milestone: 'The waiting state on the epic',
      acceptanceLine: 'The maintainer, and nobody else.',
    }),
    quotedPart: 'acceptance line "The maintainer, and nobody else."',
  },
  {
    part: 'milestone title',
    plan: planWithMilestone({
      milestone: 'The maintainer, and nobody else',
      acceptanceLine: 'The board marks the epic waiting on its maintainer.',
    }),
    quotedPart: 'milestone title "The maintainer, and nobody else"',
  },
]

describe('modelStageWriting.stageDraft', () => {
  it.each(DRAFTED_STAGES)('sends the model the draft prompt of $stage', async (drafted) => {
    const askedPrompts: string[] = []

    await modelStageWriting(
      answeringDocumentWith(drafted.markdown, askedPrompts),
      REPOSITORY_PATHS,
    ).stageDraft(drafted.briefing)

    expect(askedPrompts).toStrictEqual([stageDraftPrompt(drafted.briefing)])
  })

  it.each(DRAFTED_STAGES)('returns the $stage draft of the model unchanged', async (drafted) => {
    expect(await writingWith(drafted.markdown).stageDraft(drafted.briefing)).toBe(drafted.markdown)
  })

  it('throws UnreadableStageDraft for an empty problem definition', async () => {
    await expect(writingWith('').stageDraft(problemDefinitionDraftBriefing())).rejects.toThrow(
      UnreadableStageDraft,
    )
  })

  it('throws UnreadableStageDraft for a problem definition without section headings', async () => {
    await expect(
      writingWith('Just one paragraph.').stageDraft(problemDefinitionDraftBriefing()),
    ).rejects.toThrow(UnreadableStageDraft)
  })

  it('throws StageDraftIsTheAnswers for a draft whose headings are the questions', async () => {
    const answersUnderTheirQuestions = [
      '# A board nobody can read',
      '',
      '## Who opens the board first?',
      '',
      'The maintainer, and nobody else.',
      '',
      '## What goes wrong there?',
      '',
      'Nothing says which epic waits on me, so I open every one.',
      '',
    ].join('\n')

    await expect(
      writingWith(answersUnderTheirQuestions).stageDraft(problemDefinitionDraftBriefing()),
    ).rejects.toThrow(StageDraftIsTheAnswers)
  })

  it('throws StageDraftIsTheAnswers for a draft whose headings are labelled questions', async () => {
    const labelledQuestions = [
      '# A board nobody can read',
      '',
      '## Q1: Who opens the board first',
      '',
      'The maintainer, and nobody else.',
      '',
      '### Question 2 — What goes wrong there',
      '',
      'Nothing says which epic waits on me, so I open every one.',
      '',
    ].join('\n')

    await expect(
      writingWith(labelledQuestions).stageDraft(problemDefinitionDraftBriefing()),
    ).rejects.toThrow(StageDraftIsTheAnswers)
  })

  it('throws StageDraftIsTheAnswers when only the first heading is not a question', async () => {
    const overviewOverTheirQuestions = [
      '# A board nobody can read',
      '',
      '## Overview',
      '',
      'The board shows every epic at once, so the one that needs work is lost.',
      '',
      '## Who opens the board first?',
      '',
      'The maintainer, and nobody else.',
      '',
      '## What goes wrong there?',
      '',
      'Nothing says which epic waits on me, so I open every one.',
      '',
      '## When is the board opened?',
      '',
      'Every morning, before the stand-up.',
      '',
      '## What would help most?',
      '',
      'A mark on the epic that waits on somebody.',
      '',
    ].join('\n')

    await expect(
      writingWith(overviewOverTheirQuestions).stageDraft({
        ...problemDefinitionDraftBriefing(),
        answeredQuestions: FOUR_ANSWERS_SENT,
      }),
    ).rejects.toThrow(StageDraftIsTheAnswers)
  })

  it('returns a draft whose headings and prose are its own', async () => {
    const settledSubject = [
      '# A board nobody can read',
      '',
      '## Affected maintainer',
      '',
      'One person runs this repository, so every epic they cannot read is a day lost.',
      '',
      '## The cost of an unread board',
      '',
      'Every epic is opened in turn, because nothing marks the one that is waiting.',
      '',
    ].join('\n')

    const draft = await writingWith(settledSubject).stageDraft(problemDefinitionDraftBriefing())

    expect(draft).toBe(settledSubject)
  })

  it('throws StageDraftCitesMissingPath for a path the repository does not have', async () => {
    await expect(draftThatCitesAMissingRecord()).rejects.toThrow(StageDraftCitesMissingPath)
  })

  it('quotes the line that cites the missing path', async () => {
    await expect(draftThatCitesAMissingRecord()).rejects.toThrow(
      `The line reads: Deferred work is recorded at \`${CITED_RECORD_THAT_IS_MISSING}\` and none of it lands in this epic.`,
    )
  })

  it('returns a draft that cites a record the repository has', async () => {
    const citedRecord = 'docs/architecture/adr/ADR-002-on-a-board-nobody-can-read.md'
    const citingDraft = [
      '# A board nobody can read',
      '',
      '## Deferred work',
      '',
      `Deferred work is recorded at \`${citedRecord}\`.`,
      '',
    ].join('\n')

    const draft = await modelStageWriting(answeringDocumentWith(citingDraft), {
      pathExists: (repositoryPath) => repositoryPath === citedRecord,
      markdownAt: () => undefined,
    }).stageDraft(problemDefinitionDraftBriefing())

    expect(draft).toBe(citingDraft)
  })

  it('throws StageAcceptanceLineIsFirstPerson for an acceptance line about us', async () => {
    await expect(writingWith(FIRST_PERSON_PLAN).stageDraft(deliveryPlanBriefing())).rejects.toThrow(
      StageAcceptanceLineIsFirstPerson,
    )
  })

  it('quotes the first-person acceptance line with its deliverable', async () => {
    const refusal = writingWith(FIRST_PERSON_PLAN).stageDraft(deliveryPlanBriefing())

    await expect(refusal).rejects.toThrow('D1.1: Read the waiting state')
    await expect(refusal).rejects.toThrow('Do not plan on two of us every morning.')
  })

  it('returns a plan whose acceptance lines are conditions someone can check', async () => {
    const conditionPlan = planWithMilestone({
      milestone: 'The waiting state on the epic',
      acceptanceLine: 'Two people are not planned for every morning.',
    })

    expect(await writingWith(conditionPlan).stageDraft(deliveryPlanBriefing())).toBe(conditionPlan)
  })

  it.each(PLANS_THAT_COPY_AN_ANSWER)(
    'throws StageDeliveryPlanIsTheAnswers when the $part is an answer of the person',
    async ({ plan }) => {
      await expect(writingWith(plan).stageDraft(deliveryPlanBriefing())).rejects.toThrow(
        StageDeliveryPlanIsTheAnswers,
      )
    },
  )

  it.each(PLANS_THAT_COPY_AN_ANSWER)(
    'quotes the $part that is an answer of the person',
    async ({ plan, quotedPart }) => {
      const refusal = writingWith(plan).stageDraft(deliveryPlanBriefing())

      await expect(refusal).rejects.toThrow(quotedPart)
      await expect(refusal).rejects.toThrow('would read their interview back rather than a plan')
    },
  )

  it('returns a plan whose milestone title reuses some words of an answer', async () => {
    const agentPlan = [
      '# A board nobody can read',
      '',
      '### M1: Which epic waits on me',
      '',
      '#### D1.1: Mark the epic on the board',
      '',
      '- Acceptance criteria:',
      '  - The waiting epic carries a mark naming the person it waits on.',
      '',
    ].join('\n')

    const plan = await writingWith(agentPlan).stageDraft(deliveryPlanBriefing())

    expect(plan).toBe(agentPlan)
  })

  it('throws UnreadableStageDeliveryPlan for a plan without milestones', async () => {
    await expect(
      writingWith('Two milestones, coming soon.').stageDraft(deliveryPlanBriefing()),
    ).rejects.toThrow(UnreadableStageDeliveryPlan)
  })

  it('quotes the answer of the model that has no milestones', async () => {
    await expect(
      writingWith('Two milestones, coming soon.').stageDraft(deliveryPlanBriefing()),
    ).rejects.toThrow(/Two milestones, coming soon\./u)
  })

  it('throws UnreadableStageDeliveryPlan for a milestone without deliverables', async () => {
    const noDeliverables = '# Epic\n\n### M1: The waiting state\n\nNothing under it.\n'

    await expect(writingWith(noDeliverables).stageDraft(deliveryPlanBriefing())).rejects.toThrow(
      UnreadableStageDeliveryPlan,
    )
  })

  it('throws UnreadableStageDeliveryPlan for an empty plan', async () => {
    await expect(writingWith('').stageDraft(deliveryPlanBriefing())).rejects.toThrow(
      UnreadableStageDeliveryPlan,
    )
  })

  it('throws StageWithoutRules for a briefing without a stage file', async () => {
    await expect(
      writingWith(DELIVERY_PLAN).stageDraft({
        ...deliveryPlanBriefing(),
        stageRules: undefined,
      }),
    ).rejects.toThrow(StageWithoutRules)
  })
})
