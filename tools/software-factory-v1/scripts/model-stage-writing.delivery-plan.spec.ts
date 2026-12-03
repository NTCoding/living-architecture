import { describe, expect, it } from 'vitest'
import {
  StageWithoutObjectives,
  UnreadableStageDeliveryPlan,
  UnreadableStageDraft,
  modelStageWriting,
  stageDraftPrompt,
  type StageQuestionAnswering,
} from './model-stage-writing'
import type { StageDraftBriefing } from './stage-writing'

const OBJECTIVES = ['# problem-definition', '', '### W1 — Who', 'The people affected.'].join('\n')

const ANSWERS_SENT = [
  {
    id: 'board-reader',
    round: 1,
    question: 'Who opens the board first?',
    why: 'The draft names them.',
    answer: 'The maintainer, and nobody else.',
    answeredAt: '2026-11-29T09:00:00.000Z',
  },
  {
    id: 'what-wrong',
    round: 1,
    question: 'What goes wrong there?',
    why: 'The draft names the problem.',
    answer: 'Nothing says which epic waits on me, so I open every one.',
    answeredAt: '2026-11-29T09:01:00.000Z',
  },
]

function deliveryPlanBriefing(): StageDraftBriefing {
  return {
    stage: 'delivery-planning',
    objectives: OBJECTIVES,
    approvalChecks: undefined,
    approvedArtefacts: [],
    epicTitle: 'A board nobody can read',
    epicSummary: 'The board shows every epic at once, so the one that needs work is lost.',
    answeredQuestions: ANSWERS_SENT,
  }
}

function problemDefinitionDraftBriefing(): StageDraftBriefing {
  return {
    ...deliveryPlanBriefing(),
    stage: 'problem-definition',
  }
}

const DELIVERY_PLAN = [
  '# A board nobody can read',
  '',
  '## Milestones and deliverables',
  '',
  '### M1: The waiting state on the epic',
  '',
  '#### D1.1: Read the waiting state',
  '',
  '- Acceptance criteria:',
  '  - The maintainer, and nobody else.',
  '',
  '### M2: The badge on the board',
  '',
  '#### D2.1: Show the badge',
  '',
  '- Acceptance criteria:',
  '  - Nothing says which epic waits on me, so I open every one.',
  '',
].join('\n')

const PROBLEM_DRAFT = [
  '# A board nobody can read',
  '',
  '## Affected maintainer',
  '',
  'The maintainer opens every epic one by one because nothing marks what is waiting.',
  '',
].join('\n')

function answeringWith(answer: unknown): StageQuestionAnswering {
  return { answer: async () => answer }
}

describe('modelStageWriting, its stage draft', () => {
  it('asks the model for the delivery plan from the answers and keeps the markdown it wrote', async () => {
    const askedPrompts: string[] = []
    const answering: StageQuestionAnswering = {
      answer: async (prompt) => {
        askedPrompts.push(prompt)
        return { draft: DELIVERY_PLAN }
      },
    }

    const plan = await modelStageWriting(answering).stageDraft(deliveryPlanBriefing())

    expect(askedPrompts).toStrictEqual([stageDraftPrompt(deliveryPlanBriefing())])
    expect(plan).toBe(DELIVERY_PLAN)
  })

  it('writes a non-delivery stage draft from the answers and requires section structure', async () => {
    const askedPrompts: string[] = []
    const answering: StageQuestionAnswering = {
      answer: async (prompt) => {
        askedPrompts.push(prompt)
        return { draft: PROBLEM_DRAFT }
      },
    }

    const draft = await modelStageWriting(answering).stageDraft(problemDefinitionDraftBriefing())

    expect(askedPrompts).toStrictEqual([stageDraftPrompt(problemDefinitionDraftBriefing())])
    expect(draft).toBe(PROBLEM_DRAFT)
  })

  it('refuses a non-delivery reply without structured section headings', async () => {
    await expect(
      modelStageWriting(answeringWith({ draft: 'Just one paragraph.' })).stageDraft(
        problemDefinitionDraftBriefing(),
      ),
    ).rejects.toThrow(UnreadableStageDraft)
  })

  it('refuses a plan the milestone parser reads no milestone out of, and says what the model wrote', async () => {
    await expect(
      modelStageWriting(answeringWith({ draft: 'Two milestones, coming soon.' })).stageDraft(
        deliveryPlanBriefing(),
      ),
    ).rejects.toThrow(/Two milestones, coming soon\./u)
  })

  it('refuses a plan whose milestones carry no deliverable, because no ticket would come of it', async () => {
    const noDeliverables = '# Epic\n\n### M1: The waiting state\n\nNothing under it.\n'

    await expect(
      modelStageWriting(answeringWith({ draft: noDeliverables })).stageDraft(
        deliveryPlanBriefing(),
      ),
    ).rejects.toThrow(UnreadableStageDeliveryPlan)
  })

  it('refuses an answer that carries no draft at all', async () => {
    await expect(
      modelStageWriting(answeringWith({ milestones: [] })).stageDraft(deliveryPlanBriefing()),
    ).rejects.toThrow(UnreadableStageDeliveryPlan)
  })

  it('refuses to write a draft for a stage whose objectives it was not given', async () => {
    await expect(
      modelStageWriting(answeringWith({ draft: DELIVERY_PLAN })).stageDraft({
        ...deliveryPlanBriefing(),
        objectives: undefined,
      }),
    ).rejects.toThrow(StageWithoutObjectives)
  })
})

describe('stageDraftPrompt', () => {
  const prompt = stageDraftPrompt(deliveryPlanBriefing())

  it('carries the answers the plan is read off, question and answer together', () => {
    expect(prompt).toContain('The answers the person has sent you, in the order you asked:')
    expect(prompt).toContain('Q: Who opens the board first?')
    expect(prompt).toContain('A: The maintainer, and nobody else.')
  })

  it('names the shape the milestone parser reads', () => {
    expect(prompt).toContain('### M1: <the name of the first milestone the person asked for>')
    expect(prompt).toContain('#### D1.1: <one deliverable that gets that milestone to its end>')
    expect(prompt).toContain('- Acceptance criteria:')
  })

  it('says the plan names as many milestones as the person named, no more', () => {
    expect(prompt).toContain('One `### M<n>` heading per milestone the person named')
    expect(prompt).toContain('If they named two, the plan has two.')
  })

  it('asks for the draft as JSON carrying the markdown', () => {
    expect(prompt).toContain('{"draft":"<that markdown, with a \\n between lines>"}')
  })

  it('asks for authoritative prose without interview headings on non-delivery stages', () => {
    const prosePrompt = stageDraftPrompt(problemDefinitionDraftBriefing())
    expect(prosePrompt).toContain('do not list Q1/Q2 interview questions as section headings')
    expect(prosePrompt).toContain('{"draft":"<that markdown, with a \\n between lines>"}')
  })
})
