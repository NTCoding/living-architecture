import { describe, expect, it } from 'vitest'
import { WaitForCodeRabbit } from './wait-for-code-rabbit'
import {
  codeRabbitReview,
  conversation,
  reviewedCommit,
} from './__fixtures__/conversation-test-fixtures'

const request = { pullRequestNumber: 549, commitSha: reviewedCommit }

const NEVER = 1_000

/** CodeRabbit reviews after somebody looked this many times. */
function reviewAfter(looks: number, statuses: readonly unknown[] = []) {
  const waits: number[] = []
  const asked: string[] = []
  const command = new WaitForCodeRabbit({
    readConversation: async () =>
      conversation({ reviews: waits.length < looks ? [] : [codeRabbitReview()] }),
    readCommitStatuses: async () => statuses,
    askForReview: async (pullRequestNumber) => {
      asked.push(`asked on ${String(pullRequestNumber)} after ${String(waits.length)} waits`)
    },
    wait: async (seconds) => {
      waits.push(seconds)
    },
  })
  return { waits, asked, command }
}

function check(state: string, description: string) {
  return { context: 'CodeRabbit', state, description }
}

describe('WaitForCodeRabbit', () => {
  it('returns the review', async () => {
    expect(await reviewAfter(0).command.execute(request)).toStrictEqual({
      status: 'reviewed',
      approves: true,
      reason: null,
    })
  })

  it('returns what the check on the commit says', async () => {
    const skipped = 'Review skipped: 1528 files exceed the limit of 100'
    const { command } = reviewAfter(NEVER, [check('success', skipped)])

    expect(await command.execute(request)).toStrictEqual({
      status: 'skipped',
      approves: true,
      reason: skipped,
    })
  })

  it('waits fifteen seconds before it looks again', async () => {
    const { command, waits } = reviewAfter(2)

    await command.execute(request)

    expect(waits).toStrictEqual([15, 15])
  })

  it('asks once for a review after ten minutes', async () => {
    const { command, asked } = reviewAfter(NEVER)

    await command.execute(request)

    expect(asked).toStrictEqual(['asked on 549 after 39 waits'])
  })

  it('does not ask for a review that is in progress', async () => {
    const { command, asked } = reviewAfter(NEVER, [check('pending', 'Review in progress')])

    await command.execute(request)

    expect(asked).toStrictEqual([])
  })

  it('gives up after half an hour', async () => {
    const { command, waits } = reviewAfter(NEVER)

    await command.execute(request)

    expect(waits).toHaveLength(119)
  })

  it('reports that nobody reviewed when it gives up', async () => {
    expect(await reviewAfter(NEVER).command.execute(request)).toStrictEqual({
      status: 'not-reviewed',
      approves: false,
      reason: null,
    })
  })
})
