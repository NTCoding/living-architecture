import { describe, expect, it } from 'vitest'
import { helpfulModel, isTalk, startedRun } from './__fixtures__/build-workflow-test-fixtures'
import type { World } from './__fixtures__/build-workflow-test-fixtures'
import {
  isReviewer,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import {
  agentRaises,
  finishedWork,
  generated,
  raised,
  stoppedBecause,
  understoodAs,
} from './__fixtures__/agent-test-fixtures'

const answer = (words: string, conversation: number | null = null) => ({
  resumeData: { kind: 'answer' as const, answer: words, conversation },
})

/** A world in which one agent raises something the first few times that it works. */
function raisingWorld(
  agentId: string,
  titles: readonly (readonly string[])[],
  prompts: string[] = [],
): Partial<World> {
  return {
    generate: async (request) => {
      if (request.agentId !== agentId || isTalk(request)) return await helpfulModel(request)
      prompts.push(request.prompt)
      const now = titles[prompts.length - 1]
      return now === undefined ? await helpfulModel(request) : agentRaises(...now)
    },
  }
}

describe('an agent that raises something', () => {
  it.each([
    ['draft-plan', 'planner'],
    ['implement', 'implementer'],
  ])('makes the run wait in %s', async (step, agentId) => {
    const { started } = await startedRun(raisingWorld(agentId, [['Which port?']]))

    expect(started).toStrictEqual(
      suspended(step, {
        kind: 'question',
        conversations: [
          { ...raised('Which port?'), raisedBy: agentId, messages: [], resolved: false },
        ],
      }),
    )
  })

  it.each([
    ['draft-plan', 'planner'],
    ['implement', 'implementer'],
  ])('keeps %s waiting when the reply does not fit', async (step, agentId) => {
    const { run } = await startedRun(raisingWorld(agentId, [['Which port?']]))

    const again = await run.resume({ resumeData: { kind: 'approve' } })

    expect(again).toStrictEqual(
      suspended(step, { conversations: [expect.objectContaining({ messages: [] })] }),
    )
  })

  it.each(['planner', 'implementer'])(
    'gives the %s everything that was said when it raises something again',
    async (agentId) => {
      const prompts: string[] = []
      const { run } = await startedRun(
        raisingWorld(agentId, [['Which port?'], ['Which unit?']], prompts),
      )
      await run.resume(answer('The first answer.'))

      await run.resume(answer('The second answer.'))

      expect(prompts[2]).toMatch(
        /Which port\?: Which one\?\nPerson: The first answer\.[^]*Which unit\?: Which one\?\nPerson: The second answer\./,
      )
    },
  )

  it('keeps showing what was settled before in the same step', async () => {
    const { run } = await startedRun(
      raisingWorld('implementer', [['Which port?'], ['Which unit?']]),
    )

    const again = await run.resume(answer('The first answer.'))

    expect(again).toStrictEqual(
      suspended('implement', {
        conversations: [
          expect.objectContaining({ title: 'Which port?', resolved: true }),
          expect.objectContaining({ title: 'Which unit?', resolved: false }),
        ],
      }),
    )
  })

  it('gives everything that was decided to the reviewers', async () => {
    const reviews: string[] = []
    const asking = raisingWorld('implementer', [['Which port?'], ['Which unit?']])
    const { run } = await startedRun({
      generate: async (request) => {
        if (isReviewer(request.agentId)) reviews.push(request.prompt)
        return await (asking.generate ?? helpfulModel)(request)
      },
    })
    await run.resume(answer('The first answer.'))

    await run.resume(answer('The second answer.'))

    expect(reviews[0]).toMatch(/The first answer\.[^]*The second answer\./)
  })

  it('keeps the conversations of every step for the page of the ticket', async () => {
    const { run } = await startedRun({
      generate: async (request) =>
        !isTalk(request) &&
        request.agentId === 'implementer' &&
        !request.prompt.includes('The existing one.')
          ? agentRaises('Which port?')
          : await helpfulModel(request),
    })

    const finished = await run.resume(answer('The existing one.'))

    expect(finished).toStrictEqual(
      succeeded({
        conversations: [
          expect.objectContaining({
            title: 'Which port?',
            resolved: true,
            messages: [
              expect.objectContaining({ from: 'person', text: 'The existing one.' }),
              expect.objectContaining({ from: 'agent', text: 'I will do that.' }),
            ],
          }),
        ],
      }),
    )
  })
})

describe('the conversation of a person with an agent', () => {
  it('goes on while the person only asks something', async () => {
    const prompts: string[] = []
    const asking = raisingWorld('implementer', [['Which port?']], prompts)
    const { run } = await startedRun({
      generate: async (request) =>
        isTalk(request)
          ? understoodAs('question', 'The new one is faster.')
          : await (asking.generate ?? helpfulModel)(request),
    })

    const talked = await run.resume(answer('What is the difference?'))

    expect(talked).toStrictEqual(
      suspended('implement', {
        kind: 'question',
        conversations: [
          expect.objectContaining({
            resolved: false,
            messages: [
              expect.objectContaining({ from: 'person', text: 'What is the difference?' }),
              expect.objectContaining({ from: 'agent', text: 'The new one is faster.' }),
            ],
          }),
        ],
      }),
    )
    expect(prompts).toHaveLength(1)
  })

  it('may only read while the person has not decided', async () => {
    const access: string[] = []
    const asking = raisingWorld('implementer', [['Which port?']])
    const { run } = await startedRun({
      generate: async (request) => {
        if (isTalk(request)) access.push(request.workspaceAccess)
        return await (asking.generate ?? helpfulModel)(request)
      },
    })

    await run.resume(answer('The existing one.'))

    expect(access).toStrictEqual(['read'])
  })

  it('lets the work carry on once the person decided about everything', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      raisingWorld('implementer', [['Which port?', 'Which unit?']], prompts),
    )

    const first = await run.resume(answer('Bytes.', 2))
    const workedBetween = prompts.length
    const second = await run.resume(answer('The existing one.'))

    expect(first).toStrictEqual(
      suspended('implement', {
        conversations: [
          expect.objectContaining({ title: 'Which port?', resolved: false }),
          expect.objectContaining({ title: 'Which unit?', resolved: true }),
        ],
      }),
    )
    expect(workedBetween).toBe(1)
    expect(second).toStrictEqual(succeeded({ readyForHuman: true }))
  })
})

describe('what the person said to the planner in a run without an approval of the plan', () => {
  it('goes to the implementer', async () => {
    const prompts: string[] = []
    const asking = raisingWorld('planner', [['Bytes or lines?']])
    const { run } = await startedRun({
      generate: async (request) => {
        if (request.agentId === 'implementer') prompts.push(request.prompt)
        return await (asking.generate ?? helpfulModel)(request)
      },
    })

    await run.resume(answer('Bytes.'))

    expect(prompts[0]).toContain('Bytes or lines?: Which one?\nPerson: Bytes.')
  })

  it('is not forgotten when the implementer raises something too', async () => {
    const planner = raisingWorld('planner', [['Bytes or lines?']])
    const prompts: string[] = []
    const implementer = raisingWorld('implementer', [['Which port?']], prompts)
    const { run } = await startedRun({
      generate: async (request) =>
        await ((request.agentId === 'planner' ? planner : implementer).generate ?? helpfulModel)(
          request,
        ),
    })
    await run.resume(answer('Bytes.'))

    await run.resume(answer('The existing one.'))

    expect(prompts[1]).toMatch(/Person: Bytes\.[^]*Person: The existing one\./)
  })
})

describe('an agent that stops before its work is done', () => {
  const stoppingOnce = (prompts: string[]): Partial<World> => ({
    generate: async (request) => {
      if (request.agentId !== 'implementer' || isTalk(request)) return await helpfulModel(request)
      prompts.push(request.prompt)
      return prompts.length === 1 ? stoppedBecause('aborted') : generated(finishedWork)
    },
  })

  it('carries on from the same worktree when the person continues the run', async () => {
    const prompts: string[] = []
    const { run, started } = await startedRun(stoppingOnce(prompts))
    expect(started).toStrictEqual(suspended('implement', { kind: 'stopped' }))

    const finished = await run.resume({ resumeData: { kind: 'continue' } })

    expect(finished).toStrictEqual(succeeded({ readyForHuman: true }))
    expect(prompts[1]).toContain('You stopped before you finished. Carry on.')
  })

  it('carries on with the words of the person', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(stoppingOnce(prompts))

    await run.resume(answer('Leave the last item out.'))

    expect(prompts[1]).toContain('Person: Leave the last item out.')
  })
})
