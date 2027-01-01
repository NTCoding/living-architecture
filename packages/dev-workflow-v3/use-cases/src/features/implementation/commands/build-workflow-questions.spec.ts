import { describe, expect, it } from 'vitest'
import { helpfulModel, startedRun } from './__fixtures__/build-workflow-test-fixtures'
import type { World } from './__fixtures__/build-workflow-test-fixtures'
import {
  isReviewer,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import {
  agentAsks,
  askedQuestion,
  finishedWork,
  generated,
  plan,
  questionText,
  stoppedBecause,
} from './__fixtures__/agent-test-fixtures'

describe('the question of a planner in a run without approvals', () => {
  const askingPlanner: Partial<World> = {
    generate: async (request) =>
      request.agentId === 'planner'
        ? generated({ ...plan, needsInput: true, question: askedQuestion('Bytes or lines?') })
        : await helpfulModel(request),
  }

  it('makes the run wait', async () => {
    const { started } = await startedRun(askingPlanner)

    expect(started).toStrictEqual(
      suspended('wait-for-plan-approval', {
        kind: 'question',
        question: questionText('Bytes or lines?'),
      }),
    )
  })

  it('goes to the implementer with the answer', async () => {
    const prompts: string[] = []
    const { run } = await startedRun({
      generate: async (request) => {
        if (request.agentId === 'implementer') prompts.push(request.prompt)
        return request.agentId === 'planner'
          ? generated({ ...plan, needsInput: true, question: askedQuestion('Bytes or lines?') })
          : await helpfulModel(request)
      },
    })

    await run.resume({ resumeData: { kind: 'answer', answer: 'Bytes.' } })

    expect(prompts[0]).toContain(
      `<question>\n${questionText('Bytes or lines?')}\n</question>\n\n<answer>\nBytes.\n</answer>`,
    )
  })
})

describe('the question of an implementer', () => {
  const askingOnce = (prompts: string[], question: string | null): Partial<World> => ({
    generate: async (request) => {
      if (request.agentId === 'planner') {
        return generated({
          ...plan,
          needsInput: question !== null,
          question: question === null ? null : askedQuestion(question),
        })
      }
      if (request.agentId !== 'implementer') return await helpfulModel(request)
      prompts.push(request.prompt)
      return prompts.length === 1 ? agentAsks('Which port?') : generated(finishedWork)
    },
  })

  it('does not make it forget what the person answered to the planner', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(askingOnce(prompts, 'Bytes or lines?'))
    await run.resume({ resumeData: { kind: 'answer', answer: 'Bytes.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[1]).toMatch(/Answer: Bytes\.[^]*The existing one\./)
  })

  it('does not repeat the plan that the person approved', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(askingOnce(prompts, null), { approvals: true })
    await run.resume({ resumeData: { kind: 'approve' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[1]?.split('### 1. do the thing')).toHaveLength(2)
  })
})

describe('an agent that stops before its work is done', () => {
  it.each([
    ['draft-plan', 'planner'],
    ['implement', 'implementer'],
  ])('makes the run wait in %s', async (step, agentId) => {
    const { started } = await startedRun({
      generate: async (request) =>
        request.agentId === agentId ? agentAsks('Which port?') : await helpfulModel(request),
    })

    expect(started).toStrictEqual(
      suspended(step, { kind: 'question', question: questionText('Which port?') }),
    )
  })

  it.each([
    ['draft-plan', 'planner'],
    ['implement', 'implementer'],
  ])('keeps %s waiting when the reply does not fit', async (step, agentId) => {
    const { run } = await startedRun({
      generate: async (request) =>
        request.agentId === agentId ? agentAsks('Which port?') : await helpfulModel(request),
    })

    const again = await run.resume({ resumeData: { kind: 'approve' } })

    expect(again).toStrictEqual(
      suspended(step, { kind: 'question', question: questionText('Which port?') }),
    )
  })

  it('gives the answer of the person to the planner', async () => {
    const prompts: string[] = []
    const { run } = await startedRun({
      generate: async (request) => {
        prompts.push(request.prompt)
        return prompts.length === 1 ? agentAsks('Which port?') : await helpfulModel(request)
      },
    })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[1]).toContain(
      `Question: ${questionText('Which port?')}\nAnswer: The existing one.`,
    )
  })

  it.each(['planner', 'implementer'])(
    'gives every earlier answer to the %s when it asks again',
    async (agentId) => {
      const prompts: string[] = []
      const { run } = await startedRun({
        generate: async (request) => {
          if (request.agentId !== agentId) return await helpfulModel(request)
          prompts.push(request.prompt)
          return prompts.length < 3
            ? agentAsks(`Question ${String(prompts.length)}?`)
            : await helpfulModel(request)
        },
      })
      await run.resume({ resumeData: { kind: 'answer', answer: 'The first answer.' } })

      await run.resume({ resumeData: { kind: 'answer', answer: 'The second answer.' } })

      expect(prompts[2]).toMatch(
        /Question 1\?[^]*Answer: The first answer\.[^]*The second answer\./,
      )
    },
  )

  it('gives every answer of the person to the reviewers', async () => {
    const reviews: string[] = []
    const implementations: string[] = []
    const { run } = await startedRun({
      generate: async (request) => {
        if (isReviewer(request.agentId)) reviews.push(request.prompt)
        if (request.agentId !== 'implementer') return await helpfulModel(request)
        implementations.push(request.prompt)
        return implementations.length < 3 ? agentAsks('Which port?') : generated(finishedWork)
      },
    })
    await run.resume({ resumeData: { kind: 'answer', answer: 'The first answer.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The second answer.' } })

    expect(reviews[0]).toMatch(/The first answer\.[^]*The second answer\./)
  })

  it('gives the answer of the person to the reviewers as a decision', async () => {
    const reviews: string[] = []
    const implementations: string[] = []
    const { run } = await startedRun({
      generate: async (request) => {
        if (isReviewer(request.agentId)) reviews.push(request.prompt)
        if (request.agentId !== 'implementer') return await helpfulModel(request)
        implementations.push(request.prompt)
        return implementations.length === 1
          ? generated({ ...finishedWork, outcome: 'blocked', blockedReason: 'Which port?' })
          : generated(finishedWork)
      },
    })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(reviews[0]).toContain('Question: Which port?\nAnswer: The existing one.')
  })

  it('carries on from the same worktree when the person continues a stopped run', async () => {
    const implementations: string[] = []
    const { run, started } = await startedRun({
      generate: async (request) => {
        if (request.agentId !== 'implementer') return await helpfulModel(request)
        implementations.push(request.prompt)
        return implementations.length === 1 ? stoppedBecause('aborted') : generated(finishedWork)
      },
    })
    expect(started).toStrictEqual(suspended('implement', { kind: 'stopped' }))

    const finished = await run.resume({ resumeData: { kind: 'continue' } })

    expect(finished).toStrictEqual(succeeded({ readyForHuman: true }))
  })
})
