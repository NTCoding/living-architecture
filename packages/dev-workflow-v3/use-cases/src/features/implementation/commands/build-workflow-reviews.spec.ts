import { describe, expect, it, vi } from 'vitest'
import {
  helpfulModel,
  resolutionsFor,
  startedReview,
  startedRun,
} from './__fixtures__/build-workflow-test-fixtures'
import type { World } from './__fixtures__/build-workflow-test-fixtures'
import {
  failed,
  finding,
  isReviewer,
  recordedWorld,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import { agentRaises, dirtyWork, generated } from './__fixtures__/agent-test-fixtures'
import {
  codeRabbitComment,
  codeRabbitReview,
  conversation,
  reviewThread,
} from './__fixtures__/conversation-test-fixtures'

describe('the reviews in a cycle', () => {
  async function reviewersAskedWith(input: Readonly<Record<string, unknown>>) {
    const asked: string[] = []
    await startedReview(
      {
        generate: async (request) => {
          if (isReviewer(request.agentId)) asked.push(request.agentId)
          return await helpfulModel(request)
        },
      },
      input,
    )
    return asked
  }

  it('leave out a reviewer that already approved', async () => {
    expect(
      await reviewersAskedWith({ reviewerStatuses: { 'architecture-review': 'APPROVED' } }),
    ).toStrictEqual(['code-review', 'bug-scanner', 'task-check'])
  })

  it('leave out a reviewer that nobody chose', async () => {
    expect(await reviewersAskedWith({ reviewers: ['code-review'] })).toStrictEqual(['code-review'])
  })

  it('show the reviewer the pull request with its issue and the decisions', async () => {
    const prompts: string[] = []
    await startedReview(
      {
        generate: async (request) => {
          if (request.agentId === 'task-check') prompts.push(request.prompt)
          return await helpfulModel(request)
        },
      },
      { decisions: ['A person approved the plan.'] },
    )

    expect(prompts).toStrictEqual([
      expect.stringMatching(
        /feat\(factory\): add a review cycle[^]*The problem\.[^]*A person approved the plan\./,
      ),
    ])
  })

  async function rangeReadWith(input: Readonly<Record<string, unknown>>) {
    const asked: unknown[] = []
    await startedReview(
      {
        readPullRequestDiff: async (range) => {
          asked.push(range)
          return { change: { kind: 'whole', diff: 'diff' } }
        },
      },
      { reviewers: ['code-review'], mergeBase: 'the-merge-base', ...input },
    )
    return asked
  }

  it.each([
    ['the whole change at first', {}, 'the-merge-base'],
    ['the commits after the cycle before', { reviewedSha: 'aaa111' }, 'aaa111'],
    [
      'the whole change to a reviewer that did not finish',
      { reviewedSha: 'aaa111', reviewerStatuses: { 'code-review': 'UNFINISHED' } },
      'the-merge-base',
    ],
  ])('show %s', async (_what, input, from) => {
    expect(await rangeReadWith(input)).toStrictEqual([
      { worktreePath: '/worktrees/issue-455', from, to: '4d83240f6' },
    ])
  })

  it('start where the branch left the default branch', async () => {
    const asked: unknown[] = []
    const ranges: unknown[] = []
    await startedRun({
      findMergeBase: async (request) => {
        asked.push(request.baseBranch)
        return 'the-merge-base'
      },
      readPullRequestDiff: async ({ from }) => {
        ranges.push(from)
        return { change: { kind: 'whole', diff: 'diff' } }
      },
    })

    expect([asked, new Set(ranges)]).toStrictEqual([[null], new Set(['the-merge-base'])])
  })
})

describe('a reviewer that does not return a verdict', () => {
  /** The bug-scanner fails until it was asked this many times. The code-review has a finding. */
  function reviewersWhere(bugScannerFails: number): World['generate'] {
    const tries: string[] = []
    return async (request) => {
      if (request.agentId === 'code-review' && !request.prompt.includes('reviewed before')) {
        return generated({ status: 'OPEN_FEEDBACK', findings: [finding] })
      }
      if (request.agentId !== 'bug-scanner') return await helpfulModel(request)
      tries.push(request.agentId)
      return tries.length <= bugScannerFails ? generated('prose') : await helpfulModel(request)
    }
  }

  const ALWAYS = 1_000

  it('does not lose the findings of the other reviewers', async () => {
    const { started } = await startedReview({ generate: reviewersWhere(ALWAYS) })

    expect(started).toStrictEqual(
      succeeded({
        approved: false,
        reviewerStatuses: {
          'architecture-review': 'APPROVED',
          'code-review': 'OPEN_FEEDBACK',
          'bug-scanner': 'UNFINISHED',
          'task-check': 'APPROVED',
        },
        cycleNumber: 2,
      }),
    )
  })

  it('reviews again in the next cycle', async () => {
    const { started } = await startedRun({ generate: reviewersWhere(3) })

    expect(started).toStrictEqual(
      succeeded({
        approved: true,
        reviewerStatuses: expect.objectContaining({ 'bug-scanner': 'APPROVED' }),
      }),
    )
  })

  it('is in the report when it never finished', async () => {
    const { written, world } = recordedWorld()
    await startedRun({ ...world, generate: reviewersWhere(ALWAYS) })

    expect(written.at(-1)).toContain(
      'These reviewers did not finish their review. The page of the run in the Software Factory shows why:\n- bug-scanner\n',
    )
  })

  it('fails the run when nobody returned a verdict', async () => {
    const { started } = await startedRun({
      generate: async (request) =>
        isReviewer(request.agentId) ? generated('prose') : await helpfulModel(request),
    })

    expect(started).toStrictEqual(
      failed('The bug-scanner did not finish its review. The bug-scanner did not return'),
    )
  })

  /** The bug-scanner writes a file once the 3 other reviewers have finished. */
  function worldWhereTheBugScannerWrites(): Partial<World> {
    const states: string[] = []
    const reviewers = reviewersWhere(0)
    return {
      readWorktreeState: async () => {
        states.push(states.includes('written') ? 'written' : 'clean')
        return String(states.at(-1))
      },
      generate: async (request) => {
        if (request.agentId === 'bug-scanner') {
          await vi.waitUntil(() => states.length === 7)
          states.push('written')
        }
        return await reviewers(request)
      },
    }
  }

  it('fails the run when it changed a file', async () => {
    const { started } = await startedReview(worldWhereTheBugScannerWrites())

    expect(started).toStrictEqual(
      failed('The bug-scanner did not finish its review. The bug-scanner may only read'),
    )
  })

  it('has the findings of the others posted before the run fails', async () => {
    const posted: string[] = []
    await startedReview({
      ...worldWhereTheBugScannerWrites(),
      publishReviewFinding: async ({ comment }) => {
        posted.push(comment.body)
        return { commentId: 8000 }
      },
    })

    expect(posted).toStrictEqual([expect.stringContaining(finding.summary)])
  })
})

describe('a review cycle', () => {
  const openFeedback: World['generate'] = async (request) =>
    isReviewer(request.agentId)
      ? generated({ status: 'OPEN_FEEDBACK', findings: [finding] })
      : await helpfulModel(request)

  it('approves the change when nobody has a finding', async () => {
    const { started } = await startedReview()

    expect(started).toStrictEqual(succeeded({ approved: true, cycleNumber: 1 }))
  })

  it('moves to the next one when a reviewer has a finding', async () => {
    const { started } = await startedReview({ generate: openFeedback })

    expect(started).toStrictEqual(succeeded({ approved: false, cycleNumber: 2 }))
  })

  it('remembers the commit that was reviewed', async () => {
    const { started } = await startedReview({
      generate: openFeedback,
      checkWorkCommitted: async () => ({
        clean: true,
        hasCommit: true,
        sha: 'bbb222',
        status: '',
        changedFiles: [],
      }),
    })

    expect(started).toStrictEqual(succeeded({ reviewedSha: '4d83240f6', commitSha: 'bbb222' }))
  })

  it('runs three times at most', async () => {
    const { started } = await startedRun({ generate: openFeedback })

    expect(started).toStrictEqual(
      succeeded({ cycleNumber: 3, limitReached: true, readyForHuman: true }),
    )
  })

  it('tells the reviewers of the next cycle how a finding was answered', async () => {
    const prompts: string[] = []
    await startedRun({
      generate: async (request) => {
        if (request.agentId === 'code-review') prompts.push(request.prompt)
        return await openFeedback(request)
      },
    })

    expect(prompts[1]).toContain('addressed: The port is used now.')
  })

  it('fails the run when the worktree has changes after the feedback', async () => {
    const { started } = await startedRun({
      checkWorkCommitted: async ({ from }) =>
        from === null
          ? { clean: true, hasCommit: true, sha: '4d83240f6', status: '', changedFiles: [] }
          : { ...dirtyWork, hasCommit: true },
    })

    expect(started).toStrictEqual(
      failed('The review cycle 1 stopped. The worktree still has changes:  M src/order.ts'),
    )
  })

  it('makes the run wait when it waits itself', async () => {
    const { started } = await startedRun({
      readConversation: async () => conversation({ threads: [reviewThread()] }),
      generate: async (request) =>
        request.prompt.startsWith('Here is the feedback')
          ? agentRaises('Which port?')
          : await helpfulModel(request),
    })

    expect(started).toStrictEqual(
      suspended('review-cycle', {
        kind: 'question',
        conversations: [expect.objectContaining({ title: 'Which port?' })],
      }),
    )
  })

  it('finishes the run once the person answers', async () => {
    const feedback: string[] = []
    const { run } = await startedRun({
      readConversation: async () =>
        conversation({ threads: feedback.length < 2 ? [reviewThread()] : [] }),
      generate: async (request) => {
        if (!request.prompt.includes('Here is the feedback')) return await helpfulModel(request)
        feedback.push(request.prompt)
        return feedback.length === 1 ? agentRaises('Which port?') : resolutionsFor(request.prompt)
      },
    })

    const finished = await run.resume({
      resumeData: { kind: 'answer', answer: 'The existing one.' },
    })

    expect(feedback[1]).toContain('Which port?: Which one?\nPerson: The existing one.')
    expect(finished).toStrictEqual(succeeded({ readyForHuman: true }))
  })
})

describe('CodeRabbit in a review cycle', () => {
  const silent = async () => conversation({ reviews: [] })

  const refusing = (body: string) => async () =>
    conversation({ reviews: [], comments: [codeRabbitComment({ body })] })

  it.each([
    ['Review rate limited', 'rate-limited'],
    ['Review skipped: 1528 files exceed the limit of 100', 'skipped'],
  ])('does not block the approval with "%s"', async (body, coderabbitStatus) => {
    const { started } = await startedReview({ readConversation: refusing(body) })

    expect(started).toStrictEqual(succeeded({ approved: true, cycleNumber: 1, coderabbitStatus }))
  })

  it('makes the run wait for a person when it stays silent', async () => {
    const { started } = await startedRun({ readConversation: silent })

    expect(started).toStrictEqual(
      suspended('review-cycle', {
        kind: 'stopped',
        text: expect.stringContaining("CodeRabbit didn't review the commit 4d83240f6"),
      }),
    )
  })

  it('is waited for again when the person continues', async () => {
    const looks: string[] = []
    const { run } = await startedRun({
      readConversation: async () => {
        looks.push('looked')
        return conversation(looks.length > 120 ? {} : { reviews: [] })
      },
    })

    const finished = await run.resume({ resumeData: { kind: 'continue' } })

    expect(finished).toStrictEqual(succeeded({ coderabbitStatus: 'reviewed', approved: true }))
  })

  it('is left out when the person goes on without it', async () => {
    const { written, world } = recordedWorld()
    const { run } = await startedRun({ ...world, readConversation: silent })

    const finished = await run.resume({ resumeData: { kind: 'skip' } })

    expect(finished).toStrictEqual(succeeded({ coderabbitStatus: 'not-reviewed', approved: true }))
    expect(written.at(-1)).toContain("CodeRabbit didn't review the last commit.")
  })

  it('is still needed while the person only talks about it', async () => {
    const { run } = await startedRun({ readConversation: silent })

    const talked = await run.resume({ resumeData: { kind: 'answer', answer: 'Go on.' } })

    expect(talked).toStrictEqual(
      suspended('review-cycle', {
        kind: 'stopped',
        replies: ['continue', 'skip', 'answer'],
        conversations: [expect.objectContaining({ resolved: false })],
      }),
    )
  })

  it('keeps the run waiting when the reply does not fit', async () => {
    const { run } = await startedRun({ readConversation: silent })

    expect(await run.resume({ resumeData: { kind: 'approve' } })).toStrictEqual(
      suspended('review-cycle', { kind: 'stopped' }),
    )
  })

  it('gives its change request to the implementer', async () => {
    const prompts: string[] = []
    await startedReview({
      readConversation: async () =>
        conversation({
          reviews: [codeRabbitReview({ state: 'CHANGES_REQUESTED', body: 'Move the client.' })],
        }),
      generate: async (request) => {
        prompts.push(request.prompt)
        return await helpfulModel(request)
      },
    })

    expect(prompts.at(-1)).toContain('[coderabbit] no rule Move the client.')
  })
})
