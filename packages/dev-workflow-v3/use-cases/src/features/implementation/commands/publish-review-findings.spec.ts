import { describe, expect, it } from 'vitest'
import { PublishReviewFindings } from './publish-review-findings'
import type { ReviewFindingResult } from './publish-review-findings'
import { finding } from './__fixtures__/command-test-fixtures'
import {
  conversation,
  reviewThread,
  writtenComment,
} from './__fixtures__/conversation-test-fixtures'

async function publishedWith(
  commentOnLine: number | null,
  findings: readonly ReviewFindingResult[] = [finding],
  before = conversation(),
) {
  const written: unknown[] = []
  const publishReviewFindings = new PublishReviewFindings(
    async (request) => {
      written.push(request.comment)
      return { commentId: commentOnLine }
    },
    async (request) => {
      written.push(request.body)
      return { commentId: 7001 }
    },
    async () => before,
  )
  const { posted } = await publishReviewFindings.execute({
    pullRequestNumber: 549,
    cycleNumber: 2,
    findings,
  })
  return { written, posted }
}

describe('PublishReviewFindings', () => {
  it('posts a finding on its line', async () => {
    const { written } = await publishedWith(4306)

    expect(written).toStrictEqual([
      {
        path: 'src/order.ts',
        line: 12,
        body: expect.stringMatching(
          /^\[dev-workflow-v3\] \[cycle 2\] \[code-review\] [^]*A domain decision sits in the adapter\./,
        ),
      },
    ])
  })

  it('returns the thread comment of a finding', async () => {
    const { posted } = await publishedWith(4306)

    expect(posted).toStrictEqual([{ ...finding, commentId: 4306, inThread: true }])
  })

  it('posts a finding in the conversation when its line is not in the diff', async () => {
    const { written } = await publishedWith(null)

    expect(written[1]).toMatch(
      /^\[dev-workflow-v3\] \[cycle 2\] \[code-review\] src\/order\.ts:12: /,
    )
  })

  it('posts a finding without a line in the conversation', async () => {
    const { written } = await publishedWith(4306, [{ ...finding, file: null, line: null }])

    expect(written).toStrictEqual([
      expect.stringMatching(/^\[dev-workflow-v3\] \[cycle 2\] \[code-review\] /),
    ])
  })

  it('returns the conversation comment of a finding', async () => {
    const { posted } = await publishedWith(null)

    expect(posted).toStrictEqual([{ ...finding, commentId: 7001, inThread: false }])
  })

  describe('after an earlier try posted the finding', () => {
    const words = '**SD-005** A domain decision sits in the adapter.'
    const tags = '[dev-workflow-v3] [cycle 2] [code-review]'

    const onItsLine = conversation({
      threads: [
        reviewThread({ line: 12, comments: [writtenComment({ body: `${tags} ${words}` })] }),
      ],
    })

    const inTheConversation = conversation({
      comments: [writtenComment({ id: 7000, body: `${tags} src/order.ts:12: ${words}` })],
    })

    it.each([
      ['on its line', onItsLine, { commentId: 4306, inThread: true }],
      ['in the conversation', inTheConversation, { commentId: 7000, inThread: false }],
    ])('returns the comment %s', async (_place, before, comment) => {
      const { posted } = await publishedWith(4307, [finding], before)

      expect(posted).toStrictEqual([{ ...finding, ...comment }])
    })

    it('posts nothing', async () => {
      const { written } = await publishedWith(4307, [finding], onItsLine)

      expect(written).toStrictEqual([])
    })
  })
})
