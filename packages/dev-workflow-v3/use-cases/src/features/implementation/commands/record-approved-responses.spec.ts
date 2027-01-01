import { describe, expect, it } from 'vitest'
import { RecordApprovedResponses } from './record-approved-responses'
import {
  conversation,
  reviewThread,
  writtenComment,
} from './__fixtures__/conversation-test-fixtures'
import {
  approvedResponse,
  feedbackItem,
  recordedPullRequest,
} from './__fixtures__/feedback-test-fixtures'

const request = {
  pullRequestNumber: 600,
  pullRequestBody: '## Description',
  cycleNumber: 2,
  items: [feedbackItem()],
  responses: [approvedResponse()],
}

const rejection = approvedResponse({ action: 'reject', response: 'The adapter is right.' })

function recordedAgreement(reference: string): unknown {
  return writtenComment({
    id: 502,
    body: `[dev-workflow-v3] [cycle 2] Confirmed with user: The rule moves to the value object.${reference}`,
  })
}

async function recorded(overrides: Partial<Parameters<RecordApprovedResponses['execute']>[0]>) {
  const pullRequest = recordedPullRequest()
  const result = await new RecordApprovedResponses(pullRequest).execute({
    ...request,
    ...overrides,
  })
  return { written: pullRequest.written, result }
}

describe('RecordApprovedResponses', () => {
  it('replies with the agreement in the thread', async () => {
    const { written } = await recorded({})

    expect(written).toStrictEqual([
      'reply to 501: [dev-workflow-v3] [cycle 2] Confirmed with user: The rule moves to the value object.',
    ])
  })

  it('hands on the feedback that still needs a change', async () => {
    const { result } = await recorded({})

    expect(result.itemsToAddress).toStrictEqual([feedbackItem()])
  })

  it('resolves the thread of an approved rejection', async () => {
    const { written } = await recorded({ responses: [rejection] })

    expect(written).toStrictEqual([
      'reply to 501: [dev-workflow-v3] [cycle 2] ❌ **Rejected**: The adapter is right.',
      'resolved PRRT_1',
    ])
  })

  it('does not hand on a rejected item', async () => {
    const { result } = await recorded({ responses: [rejection] })

    expect(result.itemsToAddress).toStrictEqual([])
  })

  it('hands on an item without a response', async () => {
    const items = [feedbackItem(), feedbackItem({ commentId: 502 })]

    const { result } = await recorded({ items })

    expect(result.itemsToAddress).toStrictEqual(items)
  })

  it.each([
    [
      'the headline of the feedback under an approved fix',
      approvedResponse(),
      'About: A domain decision sits in the adapter.',
    ],
    [
      'the link to the feedback under an approved rejection',
      rejection,
      'In reply to: https://github.test/pull/600#discussion_r501',
    ],
  ])('writes %s when there is no thread', async (_what, response, about) => {
    const { written } = await recorded({
      items: [feedbackItem({ inThread: false, threadId: null })],
      responses: [response],
    })

    expect(written).toStrictEqual([expect.stringContaining(`\n\n${about}`)])
  })

  it('shows the headline when a rejected item has no link', async () => {
    const { written } = await recorded({
      items: [feedbackItem({ inThread: false, threadId: null, url: '' })],
      responses: [rejection],
    })

    expect(written).toStrictEqual([
      expect.stringContaining('About: A domain decision sits in the adapter.'),
    ])
  })

  it('keeps the pull request as it is when the scope stays the same', async () => {
    const { result } = await recorded({})

    expect(result.pullRequestBody).toBe('## Description')
  })

  it('records an approved scope change in the pull request', async () => {
    const { written } = await recorded({
      responses: [approvedResponse({ scopeChange: 'The client is deleted too.' })],
    })

    expect(written.at(-1)).toMatch(
      /^body: ## Description[^]*## Approved scope amendment[^]*The client is deleted too\./,
    )
  })

  it('does not record the same scope change twice', async () => {
    const pullRequest = recordedPullRequest()
    const responses = [approvedResponse({ scopeChange: 'The client is deleted too.' })]
    const { pullRequestBody } = await new RecordApprovedResponses(pullRequest).execute({
      ...request,
      responses,
    })
    const again = recordedPullRequest()

    await new RecordApprovedResponses({
      ...again,
      readBody: async () => pullRequestBody,
    }).execute({ ...request, responses })

    expect(again.written.filter((entry) => entry.startsWith('body:'))).toStrictEqual([])
  })

  it.each([
    [
      'the thread',
      feedbackItem(),
      conversation({
        threads: [reviewThread({ comments: [writtenComment({ id: 501 }), recordedAgreement('')] })],
      }),
    ],
    [
      'the conversation',
      feedbackItem({ inThread: false, threadId: null }),
      conversation({
        comments: [recordedAgreement('\n\nAbout: A domain decision sits in the adapter.')],
      }),
    ],
  ])('does not record an agreement twice in %s', async (_place, item, before) => {
    const pullRequest = recordedPullRequest()

    await new RecordApprovedResponses({
      ...pullRequest,
      readConversation: async () => before,
    }).execute({ ...request, items: [item] })

    expect(pullRequest.written).toStrictEqual([])
  })
})
