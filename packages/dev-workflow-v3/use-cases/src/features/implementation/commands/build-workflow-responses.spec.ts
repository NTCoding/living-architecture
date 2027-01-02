import { describe, expect, it } from 'vitest'
import {
  helpfulModel,
  isTalk,
  proposalsFor,
  startedReview,
} from './__fixtures__/build-workflow-test-fixtures'
import type { World } from './__fixtures__/build-workflow-test-fixtures'
import {
  recordedWorld,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import { agentRaises, generated } from './__fixtures__/agent-test-fixtures'
import {
  conversation,
  reviewThread,
  writtenComment,
} from './__fixtures__/conversation-test-fixtures'

describe('the approval of the responses to feedback', () => {
  const waitingFeedback = {
    readConversation: async () => conversation({ threads: [reviewThread()] }),
  }

  it('is asked before anything is posted', async () => {
    const { written, world } = recordedWorld()
    const { started } = await startedReview({ ...world, ...waitingFeedback }, { fixApproval: true })

    expect(started).toStrictEqual(suspended('wait-for-responses-approval', { kind: 'responses' }))
    expect(written).toStrictEqual([])
  })

  it('is not asked when there is no feedback', async () => {
    const { started } = await startedReview({}, { fixApproval: true })

    expect(started).toStrictEqual(succeeded({ approved: true }))
  })

  it('records the agreement before the change is pushed', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedReview({ ...world, ...waitingFeedback }, { fixApproval: true })

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(written).toStrictEqual([
      'reply to 4306: [dev-workflow-v3] [cycle 1] Confirmed with user: The port replaces the client.',
      'pushed',
      'reply to 4306: [dev-workflow-v3] [cycle 1] Done as planned: The port is used now.',
      'resolved PRRT_1',
    ])
  })

  it('gives the implementer the approved responses', async () => {
    const prompts: string[] = []
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) => {
          prompts.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { fixApproval: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(prompts.at(-1)).toContain('fix: The port replaces the client.')
  })

  it('finishes an approved rejection without a change', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedReview(
      {
        ...world,
        readConversation: async () =>
          conversation({
            threads: [
              reviewThread({ comments: [writtenComment({ author: 'coderabbitai', isBot: true })] }),
            ],
          }),
        generate: async (request) =>
          request.prompt.startsWith('Plan the responses')
            ? proposalsFor(request.prompt, 'reject')
            : await helpfulModel(request),
      },
      { fixApproval: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(written).toStrictEqual([
      'reply to 4306: [dev-workflow-v3] [cycle 1] ❌ **Rejected**: The port replaces the client.',
      'resolved PRRT_1',
      'pushed',
    ])
  })

  it('is asked again after the person wants a change', async () => {
    const prompts: string[] = []
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) => {
          prompts.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { fixApproval: true },
    )

    const again = await run.resume({ resumeData: { kind: 'answer', answer: 'Reject 1.' } })

    expect(prompts.at(-1)).toContain('Person: Reject 1.')
    expect(again).toStrictEqual(
      suspended('wait-for-responses-approval', {
        kind: 'responses',
        conversations: [
          expect.objectContaining({ title: 'The review has 1 finding', resolved: true }),
          expect.objectContaining({ title: 'The review has 1 finding', resolved: false }),
        ],
      }),
    )
  })

  it('keeps waiting when the reply does not fit', async () => {
    const { run } = await startedReview(waitingFeedback, { fixApproval: true })

    const again = await run.resume({ resumeData: { kind: 'continue' } })

    expect(again).toStrictEqual(suspended('wait-for-responses-approval', { kind: 'responses' }))
  })

  it('waits for the implementer when it has a question about the change', async () => {
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) =>
          !isTalk(request) && request.prompt.includes('Use another port.')
            ? agentRaises('Which port?')
            : await helpfulModel(request),
      },
      { fixApproval: true },
    )

    const asked = await run.resume({ resumeData: { kind: 'answer', answer: 'Use another port.' } })

    expect(asked).toStrictEqual(
      suspended('wait-for-responses-approval', {
        kind: 'question',
        conversations: [
          expect.objectContaining({ title: 'The review has 1 finding', resolved: true }),
          expect.objectContaining({ title: 'Which port?', resolved: false }),
        ],
      }),
    )
  })

  it('plans the responses again with the answer to the question of the implementer', async () => {
    const plans: string[] = []
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) => {
          if (!request.prompt.startsWith('Plan the responses')) return await helpfulModel(request)
          plans.push(request.prompt)
          return plans.length === 2 ? agentRaises('Which port?') : proposalsFor(request.prompt)
        },
      },
      { fixApproval: true },
    )
    await run.resume({ resumeData: { kind: 'answer', answer: 'Use another port.' } })

    const again = await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(plans[2]).toMatch(
      /Person: Use another port\.[^]*Which port\?[^]*Person: The existing one\./,
    )
    expect(again).toStrictEqual(suspended('wait-for-responses-approval', { kind: 'responses' }))
  })

  it('shows the implementer the newest responses and every request after its own question', async () => {
    const plans: string[] = []
    const { run } = await startedReview(
      {
        ...waitingFeedback,
        generate: async (request) => {
          if (!request.prompt.startsWith('Plan the responses')) return await helpfulModel(request)
          plans.push(request.prompt)
          if (plans.length === 3) return agentRaises('Which port?')
          return proposalsFor(request.prompt, plans.length === 2 ? 'discuss' : 'fix')
        },
      },
      { fixApproval: true },
    )
    await run.resume({ resumeData: { kind: 'answer', answer: 'Ask me about 1.' } })
    await run.resume({ resumeData: { kind: 'answer', answer: 'Use another port.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

    expect(plans[3]).toMatch(
      /1\. comment 4306 [^]*discuss: [^]*Ask me about 1\.[^]*Use another port\.[^]*The existing one\./,
    )
  })

  it('tells the reviewers of the next cycle what the person approved', async () => {
    const { run } = await startedReview(waitingFeedback, { fixApproval: true })

    const finished = await run.resume({ resumeData: { kind: 'approve' } })

    expect(finished).toStrictEqual(
      succeeded({
        decisions: [
          'A person approved this response. src/order.ts:3 [octocat] Use the port.\n  fix: The port replaces the client.',
        ],
      }),
    )
  })

  it('records an approved scope change in the pull request', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedReview(
      {
        ...world,
        ...waitingFeedback,
        generate: async (request) =>
          request.prompt.startsWith('Plan the responses')
            ? generated({
                responses: [
                  {
                    commentId: 4306,
                    problem: 'The client is in the way.',
                    action: 'fix',
                    response: 'The port replaces the client.',
                    scopeChange: 'The client is deleted too.',
                  },
                ],
              })
            : await helpfulModel(request),
      },
      { fixApproval: true },
    )

    await run.resume({ resumeData: { kind: 'approve' } })

    expect(written).toContainEqual(
      expect.stringMatching(/^body: [^]*Approved scope amendment[^]*The client is deleted too\./),
    )
  })

  describe('when the implementer cannot plan the responses', () => {
    const askingImplementer = (plans: string[]): Partial<World> => ({
      ...waitingFeedback,
      generate: async (request) => {
        if (!request.prompt.startsWith('Plan the responses')) return await helpfulModel(request)
        plans.push(request.prompt)
        return plans.length === 1 ? agentRaises('Which port?') : proposalsFor(request.prompt)
      },
    })

    it('waits for an answer', async () => {
      const { started } = await startedReview(askingImplementer([]), { fixApproval: true })

      expect(started).toStrictEqual(
        suspended('plan-responses', {
          conversations: [expect.objectContaining({ title: 'Which port?', resolved: false })],
        }),
      )
    })

    it('plans them with the answer', async () => {
      const plans: string[] = []
      const { run } = await startedReview(askingImplementer(plans), { fixApproval: true })

      await run.resume({ resumeData: { kind: 'answer', answer: 'The existing one.' } })

      expect(plans[1]).toContain('Which port?: Which one?\nPerson: The existing one.')
    })

    it('gives it every earlier answer when it asks again', async () => {
      const plans: string[] = []
      const { run } = await startedReview(
        {
          ...waitingFeedback,
          generate: async (request) => {
            if (!request.prompt.startsWith('Plan the responses')) return await helpfulModel(request)
            plans.push(request.prompt)
            return plans.length < 3 ? agentRaises('Which port?') : proposalsFor(request.prompt)
          },
        },
        { fixApproval: true },
      )
      await run.resume({ resumeData: { kind: 'answer', answer: 'The first answer.' } })

      await run.resume({ resumeData: { kind: 'answer', answer: 'The second answer.' } })

      expect(plans[2]).toMatch(/The first answer\.[^]*The second answer\./)
    })

    it('keeps waiting when the reply does not fit', async () => {
      const { run } = await startedReview(askingImplementer([]), { fixApproval: true })

      const again = await run.resume({ resumeData: { kind: 'approve' } })

      expect(again).toStrictEqual(
        suspended('plan-responses', {
          conversations: [expect.objectContaining({ title: 'Which port?', resolved: false })],
        }),
      )
    })
  })
})
