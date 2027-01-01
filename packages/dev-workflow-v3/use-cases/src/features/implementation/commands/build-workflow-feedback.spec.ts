import { describe, expect, it } from 'vitest'
import {
  helpfulModel,
  resolutionsFor,
  startedReview,
} from './__fixtures__/build-workflow-test-fixtures'
import {
  knownFinding,
  recordedWorld,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import { committedWork, generated, stoppedBecause } from './__fixtures__/agent-test-fixtures'
import { StubFailure } from './__fixtures__/command-test-fixtures'
import {
  codeRabbitReview,
  conversation,
  reviewThread,
  submittedReview,
  writtenComment,
} from './__fixtures__/conversation-test-fixtures'

describe('the feedback in a run without approvals', () => {
  const threadOfPerson = async () => conversation({ threads: [reviewThread()] })

  it('includes the open threads of people', async () => {
    const prompts: string[] = []
    await startedReview({
      readConversation: threadOfPerson,
      generate: async (request) => {
        prompts.push(request.prompt)
        return await helpfulModel(request)
      },
    })

    expect(prompts.at(-1)).toContain('src/order.ts:3 [octocat, a person] no rule Use the port.')
  })

  it('includes the changes that people request', async () => {
    const prompts: string[] = []
    await startedReview({
      readConversation: async () =>
        conversation({ reviews: [codeRabbitReview(), submittedReview()] }),
      generate: async (request) => {
        prompts.push(request.prompt)
        return await helpfulModel(request)
      },
    })

    expect(prompts.at(-1)).toContain('The whole approach needs a test.')
  })

  it('leaves out what a stranger wrote', async () => {
    const { started } = await startedReview({
      readConversation: async () =>
        conversation({
          threads: [reviewThread({ comments: [writtenComment({ association: 'NONE' })] })],
        }),
    })

    expect(started).toStrictEqual(succeeded({ approved: true }))
  })

  it('has its thread resolved after the reply', async () => {
    const { written, world } = recordedWorld()
    await startedReview({ ...world, readConversation: threadOfPerson })

    expect(written).toStrictEqual([
      'pushed',
      'reply to 4306: [dev-workflow-v3] [cycle 1] The port is used now.',
      'resolved PRRT_1',
    ])
  })

  it('gets no reply when GitHub does not have the commit', async () => {
    const { written, world } = recordedWorld()
    await startedReview({
      ...world,
      readConversation: threadOfPerson,
      requireCommitOnGithub: async () => {
        throw new StubFailure("The branch doesn't contain the commit.")
      },
    })

    expect(written).toStrictEqual(['pushed'])
  })

  it('is answered without a push when nothing was committed', async () => {
    const { written, world } = recordedWorld()
    await startedReview({
      ...world,
      readConversation: threadOfPerson,
      checkWorkCommitted: async () => ({ ...committedWork, hasCommit: false }),
      generate: async (request) =>
        request.prompt.startsWith('Here is the feedback')
          ? resolutionsFor(request.prompt, 'not-addressed')
          : await helpfulModel(request),
    })

    expect(written).toStrictEqual([
      'reply to 4306: [dev-workflow-v3] [cycle 1] The port is used now.',
    ])
  })

  it.each(['partly-addressed', 'not-addressed'])(
    'keeps its thread open when it is %s',
    async (outcome) => {
      const { written, world } = recordedWorld()
      await startedReview({
        ...world,
        readConversation: threadOfPerson,
        generate: async (request) =>
          request.prompt.startsWith('Here is the feedback')
            ? resolutionsFor(request.prompt, outcome)
            : await helpfulModel(request),
      })

      expect(written.filter((entry) => entry.startsWith('resolved'))).toStrictEqual([])
    },
  )

  it('goes to the implementer with every earlier answer when it asks again', async () => {
    const prompts: string[] = []
    const { run } = await startedReview({
      readConversation: threadOfPerson,
      generate: async (request) => {
        if (!request.prompt.startsWith('Here is the feedback')) return await helpfulModel(request)
        prompts.push(request.prompt)
        return prompts.length < 3
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : resolutionsFor(request.prompt)
      },
    })
    await run.resume({ resumeData: { kind: 'answer', answer: 'The first answer.' } })

    await run.resume({ resumeData: { kind: 'answer', answer: 'The second answer.' } })

    expect(prompts[2]).toMatch(/The first answer\.[^]*The second answer\./)
  })

  it('keeps the review waiting when the reply of the person does not fit', async () => {
    const { run } = await startedReview({
      readConversation: threadOfPerson,
      generate: async (request) =>
        request.prompt.startsWith('Here is the feedback')
          ? stoppedBecause('suspended', { question: 'Which port?' })
          : await helpfulModel(request),
    })

    const again = await run.resume({ resumeData: { kind: 'approve' } })

    expect(again).toStrictEqual(suspended('address-feedback', { question: 'Which port?' }))
  })
})

describe('the work on known findings', () => {
  it('is skipped for a finding that has no resolution', async () => {
    const { written, world } = recordedWorld()
    await startedReview(
      {
        ...world,
        generate: async (request) =>
          request.prompt.startsWith('Here is the feedback')
            ? generated({
                resolutions: [
                  { commentId: 501, outcome: 'addressed', response: 'Moved it.' },
                  { commentId: 999, outcome: 'addressed', response: 'Not a finding.' },
                ],
              })
            : await helpfulModel(request),
      },
      { findings: [knownFinding] },
    )

    expect(written).toStrictEqual(['pushed'])
  })
})
