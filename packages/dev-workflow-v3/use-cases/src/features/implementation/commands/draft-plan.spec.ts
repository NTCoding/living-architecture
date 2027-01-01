import { describe, expect, it } from 'vitest'
import { DraftPlan } from './draft-plan'
import {
  agentThatAnswers,
  agentThatWaits,
  askedQuestion,
  plan,
  questionText,
  waitingForAnswer,
} from './__fixtures__/agent-test-fixtures'
import { agentWork } from './__fixtures__/feedback-test-fixtures'

const work = {
  ...agentWork,
  issueNumber: 455,
  issueTitle: 'Guard the empty list',
  issueBody: 'An empty list crashes.',
  revision: null,
}

describe('DraftPlan', () => {
  it('returns the plan as numbered items', async () => {
    const { runAgent } = agentThatAnswers(plan)

    expect(await new DraftPlan(runAgent).execute(work)).toStrictEqual({
      outcome: {
        kind: 'drafted',
        items: plan.items,
        markdown: '### 1. do the thing\n\nChange the thing, then run its checks.',
        question: null,
        scopeChanges: [],
      },
    })
  })

  it('shows the planner the issue', async () => {
    const { runAgent, asked } = agentThatAnswers(plan)

    await new DraftPlan(runAgent).execute(work)

    expect(asked[0]?.prompt).toContain('Issue 455: Guard the empty list\n\nAn empty list crashes.')
  })

  it.each([
    [askedQuestion('Bytes or lines?'), questionText('Bytes or lines?')],
    [null, 'The planner needs input before the work can start.'],
  ])('returns a question when the planner needs input with %j', async (question, expected) => {
    const { runAgent } = agentThatAnswers({ ...plan, needsInput: true, question })

    const { outcome } = await new DraftPlan(runAgent).execute(work)

    expect(outcome).toStrictEqual(expect.objectContaining({ question: expected }))
  })

  it('shows the planner its earlier plan with everything the person said', async () => {
    const { runAgent, asked } = agentThatAnswers(plan)

    await new DraftPlan(runAgent).execute({
      ...work,
      revision: { plan: '### 1. everything', words: ['Do less.', 'Keep the adapter.'] },
    })

    expect(asked[0]?.prompt).toMatch(
      /<plan>\n### 1\. everything\n<\/plan>[^]*<person>\nDo less\.\n<\/person>\n<person>\nKeep the adapter\.\n<\/person>/,
    )
  })

  it('reminds the planner that it did not finish a plan', async () => {
    const { runAgent, asked } = agentThatAnswers(plan)

    await new DraftPlan(runAgent).execute({ ...work, revision: { plan: null, words: [] } })

    expect(asked[0]?.prompt).toContain('You started before, but you did not finish a plan.')
  })

  it('waits when the planner waits', async () => {
    expect(await new DraftPlan(agentThatWaits).execute(work)).toStrictEqual(waitingForAnswer)
  })
})
