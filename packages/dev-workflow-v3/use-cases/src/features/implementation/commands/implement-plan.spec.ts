import { describe, expect, it } from 'vitest'
import { ImplementPlan } from './implement-plan'
import {
  agentThatAnswers,
  agentThatWaits,
  committedWork,
  dirtyWork,
  finishedWork,
  waitingForAnswer,
} from './__fixtures__/agent-test-fixtures'
import { agentWork } from './__fixtures__/feedback-test-fixtures'

const work = { ...agentWork, issueNumber: 455, plan: '### 1. do the thing', answer: null }

const committed = async () => committedWork

const dirty = async () => dirtyWork

const untouched = async () => ({ ...dirtyWork, clean: true, status: '' })

describe('ImplementPlan', () => {
  it('returns the commit of the implementer', async () => {
    const { runAgent } = agentThatAnswers(finishedWork)

    expect(await new ImplementPlan(runAgent, committed).execute(work)).toStrictEqual({
      outcome: {
        kind: 'committed',
        commitSha: '4d83240f6',
        changedFiles: ['src/order.ts'],
      },
    })
  })

  it('shows the implementer the plan', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, committed).execute(work)

    expect(asked[0]?.prompt).toContain('Plan:\n### 1. do the thing')
  })

  it('requires the conventions to be read before the work', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, committed).execute(work)

    expect(asked[0]?.brief).toContain('docs/conventions/software-design.md')
  })

  it.each([
    [
      'with its question',
      { question: 'Which port?', words: 'The existing one.', earlierWords: [] },
      '<question>\nWhich port?\n</question>\n\n<answer>\nThe existing one.\n</answer>',
    ],
    [
      'without a question',
      { question: null, words: 'The existing one.', earlierWords: [] },
      'do not start again.\n\n<answer>\nThe existing one.\n</answer>',
    ],
    [
      'to carry on',
      { question: null, words: null, earlierWords: [] },
      'You stopped before you finished. Carry on.',
    ],
  ])('passes on the reply of the person %s', async (_how, answer, expected) => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, committed).execute({ ...work, answer })

    expect(asked[0]?.prompt).toContain(expected)
  })

  it('reminds the implementer of everything that the person said before', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, committed).execute({
      ...work,
      answer: { question: null, words: null, earlierWords: ['Use the port.'] },
    })

    expect(asked[0]?.prompt).toContain('<person>\nUse the port.\n</person>')
  })

  it('points the implementer at work from an earlier try', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, dirty).execute(work)

    expect(asked[0]?.prompt).toContain('work from an earlier try')
  })

  it('does not point the implementer at work in an untouched worktree', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, untouched).execute(work)

    expect(asked[0]?.prompt).not.toContain('work from an earlier try')
  })

  it('waits when the implementer waits', async () => {
    expect(await new ImplementPlan(agentThatWaits, committed).execute(work)).toStrictEqual(
      waitingForAnswer,
    )
  })

  it('waits for an answer when the implementer is blocked', async () => {
    const { runAgent } = agentThatAnswers({
      ...finishedWork,
      outcome: 'blocked',
      blockedReason: 'Which port?',
    })

    expect(await new ImplementPlan(runAgent, committed).execute(work)).toStrictEqual(
      waitingForAnswer,
    )
  })

  it('fails when the implementer is blocked without a reason', async () => {
    const { runAgent } = agentThatAnswers({ ...finishedWork, outcome: 'blocked' })

    await expect(new ImplementPlan(runAgent, committed).execute(work)).rejects.toThrow(
      'The implementer is blocked without a reason.',
    )
  })

  it('tells the implementer what is missing when the work is not committed', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, dirty).execute(work)

    expect(asked[1]?.prompt).toContain(' M src/order.ts')
  })

  it('asks the implementer three times before it waits for the person', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, dirty).execute(work)

    expect(asked).toHaveLength(3)
  })

  it('waits for the person when the work is never committed', async () => {
    const { runAgent } = agentThatAnswers(finishedWork)

    expect(await new ImplementPlan(runAgent, dirty).execute(work)).toStrictEqual({
      outcome: {
        kind: 'waiting',
        request: expect.objectContaining({
          kind: 'stopped',
          reason: expect.stringContaining('the worktree disagrees'),
        }),
      },
    })
  })
})
