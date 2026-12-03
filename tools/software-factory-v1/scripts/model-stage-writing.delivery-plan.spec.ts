import { describe, expect, it } from 'vitest'
import {
  StageWithoutObjectives,
  UnreadableStageDeliveryPlan,
  modelStageWriting,
  stageDeliveryPlanPrompt,
  type StageQuestionAnswering,
} from './model-stage-writing'
import type { StageDeliveryPlanBriefing } from './stage-writing'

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

function problemDefinitionPlanBriefing(): StageDeliveryPlanBriefing {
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

const DELIVERY_PLAN = [
  '# A board nobody can read',
  '',
  'Written from your 2 answers.',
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

function answeringWith(answer: unknown): StageQuestionAnswering {
  return { answer: async () => answer }
}

describe('modelStageWriting, its delivery plan', () => {
  it('asks the model for the plan from the answers and keeps the markdown it wrote', async () => {
    const askedPrompts: string[] = []
    const answering: StageQuestionAnswering = {
      answer: async (prompt) => {
        askedPrompts.push(prompt)
        return { plan: DELIVERY_PLAN }
      },
    }

    const plan = await modelStageWriting(answering).deliveryPlan(problemDefinitionPlanBriefing())

    expect(askedPrompts).toStrictEqual([stageDeliveryPlanPrompt(problemDefinitionPlanBriefing())])
    expect(plan).toBe(DELIVERY_PLAN)
  })

  it('refuses a plan the milestone parser reads no milestone out of, and says what the model wrote', async () => {
    await expect(
      modelStageWriting(answeringWith({ plan: 'Two milestones, coming soon.' })).deliveryPlan(
        problemDefinitionPlanBriefing(),
      ),
    ).rejects.toThrow(/Two milestones, coming soon\./u)
  })

  it('refuses a plan whose milestones carry no deliverable, because no ticket would come of it', async () => {
    const noDeliverables = '# Epic\n\n### M1: The waiting state\n\nNothing under it.\n'

    await expect(
      modelStageWriting(answeringWith({ plan: noDeliverables })).deliveryPlan(
        problemDefinitionPlanBriefing(),
      ),
    ).rejects.toThrow(UnreadableStageDeliveryPlan)
  })

  it('refuses an answer that carries no plan at all', async () => {
    await expect(
      modelStageWriting(answeringWith({ milestones: [] })).deliveryPlan(
        problemDefinitionPlanBriefing(),
      ),
    ).rejects.toThrow(UnreadableStageDeliveryPlan)
  })

  it('refuses to write a plan for a stage whose objectives it was not given', async () => {
    await expect(
      modelStageWriting(answeringWith({ plan: DELIVERY_PLAN })).deliveryPlan({
        ...problemDefinitionPlanBriefing(),
        objectives: undefined,
      }),
    ).rejects.toThrow(StageWithoutObjectives)
  })
})

describe('stageDeliveryPlanPrompt', () => {
  const prompt = stageDeliveryPlanPrompt(problemDefinitionPlanBriefing())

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

  it('asks for the plan as JSON carrying the markdown', () => {
    expect(prompt).toContain('{"plan":"<that markdown, with a \\n between lines>"}')
  })
})
