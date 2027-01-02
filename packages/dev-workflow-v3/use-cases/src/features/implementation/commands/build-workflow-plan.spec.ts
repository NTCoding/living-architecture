import { describe, expect, it } from 'vitest'
import { helpfulModel, isTalk, startedRun } from './__fixtures__/build-workflow-test-fixtures'
import {
  isReviewer,
  recordedWorld,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import { agentRaises, generated, plan, understoodAs } from './__fixtures__/agent-test-fixtures'

describe('the approval of the plan', () => {
  it('waits for a person after the plan is on the issue', async () => {
    const { written, world } = recordedWorld()
    const { started } = await startedRun(world, { planApproval: true })

    expect(started).toStrictEqual(
      suspended('wait-for-plan-approval', {
        kind: 'plan',
        plan: '### 1. do the thing\n\nChange the thing, then run its checks.',
      }),
    )
    expect(written).toStrictEqual([expect.stringContaining('resume 455 --approve')])
  })

  it('waits by default', async () => {
    const { started } = await startedRun({}, { planApproval: undefined })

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
      { planApproval: true },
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
          !isTalk(request) && request.prompt.includes('Leave the adapter alone.')
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request),
      },
      { planApproval: true },
    )

    const again = await run.resume({
      resumeData: { kind: 'answer', answer: 'Leave the adapter alone.' },
    })

    expect(again).toStrictEqual(
      suspended('wait-for-plan-approval', {
        plan: '### 1. the smaller thing\n\nDo it.',
        conversations: [
          expect.objectContaining({ title: 'The plan is ready', resolved: true }),
          expect.objectContaining({ title: 'The changed plan is ready', resolved: false }),
        ],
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
          return !isTalk(request) && request.prompt.includes('Leave the adapter alone.')
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request)
        },
      },
      { planApproval: true },
    )
    await run.resume({ resumeData: { kind: 'answer', answer: 'Leave the adapter alone.' } })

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
      { planApproval: true },
    )
    await run.resume({ resumeData: { kind: 'answer', answer: 'Leave the adapter alone.' } })

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(reviews[0]).toMatch(
      /<decision>\nThis was said about the plan:\n[^]*Person: Leave the adapter alone\.\n[^]*<\/decision>\n<decision>\nA person approved this plan:\n### 1\./,
    )
  })

  it('answers a question about the plan without writing it again', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedRun(
      {
        ...world,
        generate: async (request) =>
          isTalk(request)
            ? understoodAs('question', 'It is the shared one.')
            : await helpfulModel(request),
      },
      { planApproval: true },
    )

    const again = await run.resume({
      resumeData: { kind: 'answer', answer: 'Which adapter is it?' },
    })

    expect(again).toStrictEqual(
      suspended('wait-for-plan-approval', {
        kind: 'plan',
        replies: ['approve', 'answer'],
        conversations: [expect.objectContaining({ title: 'The plan is ready', resolved: false })],
      }),
    )
    expect(written).toHaveLength(1)
  })

  it('keeps waiting when the reply does not fit', async () => {
    const { run } = await startedRun({}, { planApproval: true })

    const again = await run.resume({ resumeData: { kind: 'continue' } })

    expect(again).toStrictEqual(suspended('wait-for-plan-approval', { kind: 'plan' }))
  })

  it('waits for the planner when it has a question about the change', async () => {
    const { run } = await startedRun(
      {
        generate: async (request) =>
          !isTalk(request) && request.prompt.includes('Use the port.')
            ? agentRaises('Which port?')
            : await helpfulModel(request),
      },
      { planApproval: true },
    )

    const asked = await run.resume({ resumeData: { kind: 'answer', answer: 'Use the port.' } })

    expect(asked).toStrictEqual(
      suspended('wait-for-plan-approval', {
        kind: 'question',
        plan: '### 1. do the thing\n\nChange the thing, then run its checks.',
        conversations: [
          expect.objectContaining({ title: 'The plan is ready', resolved: true }),
          expect.objectContaining({ title: 'Which port?', resolved: false }),
        ],
      }),
    )
  })

  it('writes the plan again with the answer to the question of the planner', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          if (isTalk(request)) return await helpfulModel(request)
          prompts.push(request.prompt)
          return prompts.length === 2 ? agentRaises('Which port?') : await helpfulModel(request)
        },
      },
      { planApproval: true },
    )
    await run.resume({ resumeData: { kind: 'answer', answer: 'Use the port.' } })

    const again = await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[2]).toMatch(
      /Person: Use the port\.[^]*Which port\?[^]*Person: The existing one\./,
    )
    expect(again).toStrictEqual(suspended('wait-for-plan-approval', { kind: 'plan' }))
  })

  it('shows the planner the newest plan and every request after its own question', async () => {
    const prompts: string[] = []
    const { run } = await startedRun(
      {
        generate: async (request) => {
          if (isTalk(request)) return await helpfulModel(request)
          prompts.push(request.prompt)
          if (prompts.length === 3) return agentRaises('Which port?')
          return prompts.length === 2
            ? generated({ ...plan, items: [{ name: 'the smaller thing', description: 'Do it.' }] })
            : await helpfulModel(request)
        },
      },
      { planApproval: true },
    )
    await run.resume({ resumeData: { kind: 'answer', answer: 'Do less.' } })
    await run.resume({ resumeData: { kind: 'answer', answer: 'Use a port.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(prompts[3]).toMatch(
      /<plan>\n### 1\. the smaller thing[^]*Do less\.[^]*Use a port\.[^]*Person: The existing one\./,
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
      { planApproval: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(bodies[0]).toMatch(
      /## Approved scope amendment[^]*The adapter stays, because it is shared\./,
    )
  })
})
