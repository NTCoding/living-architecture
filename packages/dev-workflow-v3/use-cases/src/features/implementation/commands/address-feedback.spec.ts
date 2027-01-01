import { describe, expect, it } from 'vitest'
import { AddressFeedback } from './address-feedback'
import {
  agentThatAnswers,
  agentThatWaits,
  committedWork,
  dirtyWork,
  waitingForAnswer,
} from './__fixtures__/agent-test-fixtures'
import { agentWork, approvedResponse, feedbackItem } from './__fixtures__/feedback-test-fixtures'

const work = {
  ...agentWork,
  subject: 'pull-request-600',
  items: [feedbackItem()],
  approvedResponses: null,
  baseSha: 'aaa111',
  answer: null,
}

const resolution = { commentId: 501, outcome: 'addressed', response: 'Moved the rule.' }

const committed = async () => committedWork

async function askedWith(overrides: Partial<Parameters<AddressFeedback['execute']>[0]>) {
  const { runAgent, asked } = agentThatAnswers({ resolutions: [resolution] })
  await new AddressFeedback(runAgent, committed).execute({ ...work, ...overrides })
  return asked[0]
}

describe('AddressFeedback', () => {
  it('returns what was done about every item', async () => {
    const { runAgent } = agentThatAnswers({ resolutions: [resolution] })

    expect(await new AddressFeedback(runAgent, committed).execute(work)).toStrictEqual({
      outcome: {
        kind: 'committed',
        resolutions: [resolution],
      },
    })
  })

  it('compares the work with the commit that was reviewed', async () => {
    const compared: unknown[] = []
    const { runAgent } = agentThatAnswers({ resolutions: [resolution] })

    await new AddressFeedback(runAgent, async (request) => {
      compared.push(request)
      return committedWork
    }).execute(work)

    expect(compared.at(-1)).toStrictEqual({
      worktreePath: '/worktrees/issue-455',
      from: 'aaa111',
    })
  })

  it.each([
    [
      'a finding on a line',
      feedbackItem(),
      '- comment 501 src/order.ts:12 [code-review] SD-005 A domain decision sits in the adapter.',
    ],
    [
      'the words of a person about the pull request',
      feedbackItem({ source: 'person', reviewer: 'octocat', rule: null, file: null, line: null }),
      '- comment 501 the pull request [octocat, a person] no rule A domain decision sits in the adapter.',
    ],
  ])('shows the implementer %s', async (_what, item, expected) => {
    expect((await askedWith({ items: [item] }))?.prompt).toContain(expected)
  })

  it('gives the implementer the approved responses', async () => {
    const asked = await askedWith({ approvedResponses: [approvedResponse()] })

    expect(asked?.prompt).toContain(
      'A person approved these responses. Do exactly this:\n- comment 501: src/order.ts:12 [code-review] A domain decision sits in the adapter.\n  fix: The rule moves to the value object.',
    )
  })

  it('gives the implementer the response that a person agreed to earlier', async () => {
    const asked = await askedWith({ items: [feedbackItem({ agreed: 'The rule moves.' })] })

    expect(asked?.prompt).toContain(
      'A person approved these responses. Do exactly this:\n- comment 501: The rule moves.',
    )
  })

  it('shows no approved responses when nobody approved any', async () => {
    expect((await askedWith({}))?.prompt).not.toContain('Do exactly this')
  })

  it('has another brief when the responses are approved', async () => {
    const free = await askedWith({})
    const agreed = await askedWith({ approvedResponses: [approvedResponse()] })

    expect(agreed?.brief).not.toBe(free?.brief)
  })

  it.each([
    [
      { question: 'Which port?', words: 'The existing one.', earlierWords: [] },
      'You asked: Which port?\nThe person answered: The existing one.',
    ],
    [
      { question: null, words: 'The existing one.', earlierWords: [] },
      '\nThe person answered: The existing one.',
    ],
    [
      { question: null, words: null, earlierWords: [] },
      'You stopped before you finished. Carry on.',
    ],
  ])('passes on the reply %j', async (answer, expected) => {
    expect((await askedWith({ answer }))?.prompt).toContain(expected)
  })

  it('reminds the implementer of everything that the person said before', async () => {
    const answer = { question: null, words: null, earlierWords: ['Use the port.'] }

    expect((await askedWith({ answer }))?.prompt).toContain('<person>\nUse the port.\n</person>')
  })

  it('points the implementer at work from an earlier try', async () => {
    expect((await askedWith({}))?.prompt).toContain('work from an earlier try')
  })

  it('waits when the implementer waits', async () => {
    expect(await new AddressFeedback(agentThatWaits, committed).execute(work)).toStrictEqual(
      waitingForAnswer,
    )
  })

  it('tells the implementer which items have no response', async () => {
    const { runAgent, asked } = agentThatAnswers({ resolutions: [] }, { resolutions: [resolution] })

    await new AddressFeedback(runAgent, committed).execute(work)

    expect(asked[1]?.prompt).toContain('These findings have no response: 501.')
  })

  it('asks for the commit when the implementer claims a fix without one', async () => {
    const { runAgent, asked } = agentThatAnswers({ resolutions: [resolution] })
    const nothingCommitted = async () => ({ ...committedWork, hasCommit: false })

    await new AddressFeedback(runAgent, nothingCommitted).execute(work)

    expect(asked[1]?.prompt).toContain('The branch has no commit of yours yet.')
  })

  it('needs no commit when the implementer changed nothing', async () => {
    const rejected = { ...resolution, outcome: 'not-addressed' }
    const { runAgent } = agentThatAnswers({ resolutions: [rejected] })
    const nothingCommitted = async () => ({ ...committedWork, hasCommit: false })

    expect(await new AddressFeedback(runAgent, nothingCommitted).execute(work)).toStrictEqual({
      outcome: { kind: 'committed', resolutions: [rejected] },
    })
  })

  it('waits for the person when the change is never committed', async () => {
    const { runAgent } = agentThatAnswers({ resolutions: [resolution] })

    expect(await new AddressFeedback(runAgent, async () => dirtyWork).execute(work)).toStrictEqual({
      outcome: {
        kind: 'waiting',
        request: expect.objectContaining({
          kind: 'stopped',
          reason: expect.stringMatching(/ M src\/order\.ts[^]*Every finding has a response\./),
        }),
      },
    })
  })
})
