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

  it('passes on what the person said', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, committed).execute({
      ...work,
      answer: { words: ['Use the port.', 'Keep the name.'], wasStopped: false },
    })

    expect(asked[0]?.prompt).toContain(
      '<person>\nUse the port.\n</person>\n<person>\nKeep the name.\n</person>',
    )
    expect(asked[0]?.prompt).not.toContain('Carry on.')
  })

  it('tells an implementer that stopped to carry on', async () => {
    const { runAgent, asked } = agentThatAnswers(finishedWork)

    await new ImplementPlan(runAgent, committed).execute({
      ...work,
      answer: { words: [], wasStopped: true },
    })

    expect(asked[0]?.prompt).toContain('You stopped before you finished. Carry on.')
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
          conversations: [
            expect.objectContaining({
              title: 'My work is not committed',
              context: 'I said that my work is complete, but not all of it has a commit.',
            }),
          ],
        }),
      },
    })
  })
})
