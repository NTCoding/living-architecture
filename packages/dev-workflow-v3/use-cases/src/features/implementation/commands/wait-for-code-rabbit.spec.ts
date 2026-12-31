import { describe, expect, it } from 'vitest'
import { WaitForCodeRabbit } from './wait-for-code-rabbit'
import {
  codeRabbitReview,
  conversation,
  reviewedCommit,
} from './__fixtures__/conversation-test-fixtures'

const request = { pullRequestNumber: 549, commitSha: reviewedCommit }

/** CodeRabbit reviews after it was asked this many times. */
function reviewAfter(attempts: number) {
  const waits: number[] = []
  const wait = async (seconds: number) => {
    waits.push(seconds)
  }
  const read = async () =>
    conversation({ reviews: waits.length < attempts ? [] : [codeRabbitReview()] })
  return { waits, waitForCodeRabbit: new WaitForCodeRabbit(read, wait) }
}

describe('WaitForCodeRabbit', () => {
  it('returns the review', async () => {
    const { waitForCodeRabbit } = reviewAfter(0)

    expect(await waitForCodeRabbit.execute(request)).toStrictEqual({
      status: 'reviewed',
      approves: true,
    })
  })

  it('waits fifteen seconds before it looks again', async () => {
    const { waitForCodeRabbit, waits } = reviewAfter(2)

    await waitForCodeRabbit.execute(request)

    expect(waits).toStrictEqual([15, 15])
  })

  it('gives up after ten minutes', async () => {
    const { waitForCodeRabbit, waits } = reviewAfter(1000)

    await waitForCodeRabbit.execute(request)

    expect(waits).toHaveLength(39)
  })

  it('reports that nobody reviewed when it gives up', async () => {
    const { waitForCodeRabbit } = reviewAfter(1000)

    expect(await waitForCodeRabbit.execute(request)).toStrictEqual({
      status: 'not-reviewed',
      approves: false,
    })
  })
})
