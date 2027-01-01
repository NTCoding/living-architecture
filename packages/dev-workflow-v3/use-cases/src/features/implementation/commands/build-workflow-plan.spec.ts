import { describe, expect, it } from 'vitest'
import { helpfulModel, startedRun } from './__fixtures__/build-workflow-test-fixtures'
import {
  isReviewer,
  recordedWorld,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import { generated, plan, stoppedBecause } from './__fixtures__/agent-test-fixtures'

describe('the approval of the plan', () => {
  it('waits for a person after the plan is on the issue', async () => {
    const { written, world } = recordedWorld()
    const { started } = await startedRun(world, { approvals: true })

    expect(started).toStrictEqual(
      suspended('wait-for-plan-approval', {
        kind: 'plan',
        plan: '### 1. do the thing\n\nChange the thing, then run its checks.',
      }),
    )
    expect(written).toStrictEqual([expect.stringContaining('resume 455 --approve')])
  })

  it('waits by default', async () => {
    const { started } = await startedRun({}, { approvals: undefined })

    expect(started.status).toBe('suspended')
  })

  it('implements the plan once the person approves it', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          if (request.agentId === 'implementer') prompts.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { approvals: true },
    )

    const finished = await run.resume({ resumeData: { kind: 'approve' } })

    expect(finished).toStrictEqual(succeeded({ readyForHuman: true }))
    expect(prompts[0]).toContain('### 1. do the thing')
  })

  it('asks again with a new plan when the person wants a change', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedRun(
      {
        ...world,
        generate: async (request) =>
          request.prompt.includes('Leave the adapter alone.')
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request),
      },
      { approvals: true },
    )

    const again = await run.resume({
      resumeData: { kind: 'change', changes: 'Leave the adapter alone.' },
    })

    expect(again).toStrictEqual(
      suspended('wait-for-plan-approval', {
        plan: '### 1. the smaller thing\n\nDo it.',
        earlierWords: ['Leave the adapter alone.'],
      }),
    )
    expect(written.at(-1)).toContain('### 1. the smaller thing')
  })

  it('implements the plan that the person saw last', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          if (request.agentId === 'implementer') prompts.push(request.prompt)
          return request.prompt.includes('Leave the adapter alone.')
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Leave the adapter alone.' } })

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(prompts[0]).toContain('### 1. the smaller thing')
  })

  it('shows the reviewers the words of the person before the plan they approved', async () => {
    const reviews: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          if (isReviewer(request.agentId)) reviews.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Leave the adapter alone.' } })

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(reviews[0]).toMatch(
      /<decision>\nA person said about the plan: Leave the adapter alone\.\n<\/decision>\n<decision>\nA person approved this plan:\n### 1\./,
    )
  })

  it('keeps waiting when the reply does not fit', async () => {
    const { run } = await startedRun({}, { approvals: true })

    const again = await run.resume({ resumeData: { kind: 'continue' } })

    expect(again).toStrictEqual(suspended('wait-for-plan-approval', { kind: 'plan' }))
  })

  it('waits for the planner when it has a question about the change', async () => {
    const { run } = await startedRun(
      {
        generate: async (request) =>
          request.prompt.includes('Use the port.')
            ? stoppedBecause('suspended', { question: 'Which port?' })
            : await helpfulModel(request),
      },
      { approvals: true },
    )

    const asked = await run.resume({ resumeData: { kind: 'change', changes: 'Use the port.' } })

    expect(asked).toStrictEqual(
      suspended('wait-for-plan-approval', { kind: 'question', question: 'Which port?' }),
    )
  })

  it('writes the plan again with the answer to the question of the planner', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          prompts.push(request.prompt)
          return prompts.length === 2
            ? stoppedBecause('suspended', { question: 'Which port?' })
            : await helpfulModel(request)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Use the port.' } })

    const again = await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[2]).toContain('Question: Which port?\nAnswer: The existing one.')
    expect(again).toStrictEqual(suspended('wait-for-plan-approval', { kind: 'plan' }))
  })

  it('shows the planner the newest plan and every request after its own question', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          prompts.push(request.prompt)
          if (prompts.length === 3) return stoppedBecause('suspended', { question: 'Which port?' })
          return prompts.length === 2
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request)
        },
      },
      { approvals: true },
    )
    await run.resume({ resumeData: { kind: 'change', changes: 'Do less.' } })
    await run.resume({ resumeData: { kind: 'change', changes: 'Use a port.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[3]).toMatch(
      /<plan>\n### 1\. the smaller thing[^]*Do less\.[^]*Use a port\.[^]*Answer: The existing one\./,
    )
  })

  it('records the approved scope changes in the pull request', async () => {
    const bodies: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) =>
          request.agentId === 'planner'
            ? generated({ ...plan, scopeChanges: ['The adapter stays, because it is shared.'] })
            : await helpfulModel(request),
        openPullRequest: async ({ description }) => {
          bodies.push(description)
          return { number: 549, url: 'https://github.test/pull/549' }
        },
      },
      { approvals: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(bodies[0]).toMatch(
      /## Approved scope amendment[^]*The adapter stays, because it is shared\./,
    )
  })
})
