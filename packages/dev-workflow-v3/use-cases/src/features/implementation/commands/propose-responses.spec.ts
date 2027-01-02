import { describe, expect, it } from 'vitest'
import { ProposeResponses } from './propose-responses'
import {
  agentThatAnswers,
  agentThatWaits,
  waitingForAnswer,
} from './__fixtures__/agent-test-fixtures'
import { agentWork, approvedResponse, feedbackItem } from './__fixtures__/feedback-test-fixtures'

const work = {
  ...agentWork,
  subject: 'pull-request-600',
  items: [feedbackItem()],
  revision: null,
}

const proposal = {
  commentId: 501,
  problem: 'The adapter decides too much.',
  action: 'fix',
  response: 'The rule moves to the value object.',
  scopeChange: null,
}

const rejection = { ...proposal, action: 'reject', response: 'The adapter is right.' }

async function proposedFor(item: ReturnType<typeof feedbackItem>, answer: unknown = proposal) {
  const { runAgent } = agentThatAnswers({ responses: [answer] })
  const { outcome: proposed } = await new ProposeResponses(runAgent).execute({
    ...work,
    items: [item],
  })
  return proposed.kind === 'proposed' ? proposed.responses[0] : proposed
}

async function promptFor(overrides: Partial<Parameters<ProposeResponses['execute']>[0]>) {
  const { runAgent, asked } = agentThatAnswers({ responses: [proposal] })
  await new ProposeResponses(runAgent).execute({ ...work, ...overrides })
  return asked[0]?.prompt
}

describe('ProposeResponses', () => {
  it('returns a response to every piece of feedback', async () => {
    expect(await proposedFor(feedbackItem())).toStrictEqual(approvedResponse())
  })

  it.each([
    [{ line: null }, 'src/order.ts'],
    [{ file: null, line: null }, 'the pull request'],
  ])('shows the place of feedback at %j', async (place, expected) => {
    expect(await proposedFor(feedbackItem(place))).toStrictEqual(
      expect.objectContaining({ place: expected }),
    )
  })

  it('leaves the rejection of a person to a person', async () => {
    expect(await proposedFor(feedbackItem({ source: 'person' }), rejection)).toStrictEqual(
      expect.objectContaining({ action: 'discuss' }),
    )
  })

  it('may reject the feedback of a reviewer', async () => {
    expect(await proposedFor(feedbackItem(), rejection)).toStrictEqual(
      expect.objectContaining({ action: 'reject' }),
    )
  })

  it('shows the implementer who raised the feedback', async () => {
    expect(await promptFor({})).toContain(
      '<item comment="501" place="src/order.ts:12" raisedBy="code-review" source="agent">\nRule: SD-005\nA domain decision sits in the adapter.\n</item>',
    )
  })

  it('leaves out the rule when the feedback has none', async () => {
    expect(await promptFor({ items: [feedbackItem({ rule: null })] })).not.toContain('Rule:')
  })

  it('shows the implementer the earlier responses with everything the person said', async () => {
    const prompt = await promptFor({
      revision: { responses: [approvedResponse()], words: ['Reject 1.'] },
    })

    expect(prompt).toMatch(
      /1\. comment 501 src\/order\.ts:12 \[code-review\][^]*<person>\nReject 1\.\n<\/person>/,
    )
  })

  it('reminds the implementer that it did not plan the responses', async () => {
    expect(await promptFor({ revision: { responses: [], words: [] } })).toContain(
      'You started before, but you did not plan the responses.',
    )
  })

  it('waits when the implementer waits', async () => {
    expect(await new ProposeResponses(agentThatWaits).execute(work)).toStrictEqual(waitingForAnswer)
  })

  it('asks again for the feedback without a response', async () => {
    const { runAgent, asked } = agentThatAnswers({ responses: [] }, { responses: [proposal] })

    await new ProposeResponses(runAgent).execute(work)

    expect(asked[1]?.prompt).toContain('You did not plan a response to these comments: 501.')
  })

  it('waits for the person when a response is still missing', async () => {
    const { runAgent } = agentThatAnswers({ responses: [] })

    expect(await new ProposeResponses(runAgent).execute(work)).toStrictEqual({
      outcome: {
        kind: 'waiting',
        request: expect.objectContaining({
          kind: 'stopped',
          conversations: [
            expect.objectContaining({
              context: "I didn't say what I want to do about every finding of the review.",
            }),
          ],
        }),
      },
    })
  })
})
