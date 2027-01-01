import { describe, expect, it } from 'vitest'
import { ReportReview } from './report-review'
import { recordedPullRequest } from './__fixtures__/feedback-test-fixtures'

const review = {
  kind: 'ready',
  pullRequestNumber: 600,
  cycleNumber: 2,
  approved: true,
  reviewers: ['code-review', 'task-check'],
  reviewerStatuses: { 'code-review': 'APPROVED' },
  unfinishedReviews: [],
  coderabbitStatus: 'reviewed',
  coderabbitReason: null,
  githubChecks: 'passed',
  openThreads: [],
  changesRequestedBy: [],
} as const

async function reportFor(overrides: Partial<Parameters<ReportReview['execute']>[0]>) {
  const { commentOnPullRequest } = recordedPullRequest()
  const { body } = await new ReportReview(commentOnPullRequest).execute({
    ...review,
    ...overrides,
  })
  return body
}

describe('ReportReview', () => {
  it('comments the report on the pull request', async () => {
    const { written, commentOnPullRequest } = recordedPullRequest()

    const { body } = await new ReportReview(commentOnPullRequest).execute(review)

    expect(written).toStrictEqual([`comment: ${body}`])
  })

  it('shows the verdict of every reviewer', async () => {
    expect(await reportFor({})).toContain(
      'Verdicts:\n- code-review: APPROVED\n- task-check: DID_NOT_RUN\n- coderabbit: REVIEWED',
    )
  })

  it.each([
    [true, 'The reviewers approved the change.'],
    [false, 'The review cycle limit was reached.'],
  ])('shows how the cycles ended when approved is %s', async (approved, expected) => {
    expect(await reportFor({ approved })).toContain(`Review cycles run: 2\n${expected}`)
  })

  it('leaves out the cycles that only handled the checks of GitHub', async () => {
    expect(await reportFor({ cycleNumber: 5 })).toContain('Review cycles run: 3\n')
  })

  it.each([
    ['passed', 'All checks on GitHub passed.'],
    ['left-out', 'Not all checks on GitHub passed. A person decided to go on without them.'],
  ] as const)('shows that the checks on GitHub are %s', async (githubChecks, expected) => {
    expect(await reportFor({ githubChecks })).toContain(expected)
  })

  it.each([
    ['rate-limited', '- coderabbit: SKIPPED - RATE LIMITED'],
    ['skipped', '- coderabbit: SKIPPED\n'],
    ['not-reviewed', '- coderabbit: DID NOT REVIEW'],
  ] as const)('shows that CodeRabbit is %s', async (coderabbitStatus, expected) => {
    expect(await reportFor({ coderabbitStatus })).toContain(expected)
  })

  it.each(['rate-limited', 'skipped', 'not-reviewed'] as const)(
    'tells the person what to do when CodeRabbit is %s',
    async (coderabbitStatus) => {
      expect(await reportFor({ coderabbitStatus })).toContain(
        "CodeRabbit didn't review the last commit. Ask it for a review or decide without one.",
      )
    },
  )

  it('shows why CodeRabbit did not review', async () => {
    const coderabbitReason = 'Review skipped: 1528 files exceed the limit of 100'

    expect(await reportFor({ coderabbitStatus: 'skipped', coderabbitReason })).toContain(
      'Its reason: Review skipped: 1528 files exceed the limit of 100',
    )
  })

  it.each(['ready', 'reviewed'] as const)(
    'lists the reviews that were not finished in the report of kind %s',
    async (kind) => {
      const unfinishedReviews = [{ reviewer: 'task-check' }]

      expect(await reportFor({ kind, unfinishedReviews })).toContain(
        'These reviewers did not finish their review. The page of the run in the Software Factory shows why:\n- task-check',
      )
    },
  )

  it('lists the threads that are still open', async () => {
    expect(await reportFor({ openThreads: ['src/order.ts:3 [octocat] Use it.'] })).toContain(
      'Threads that are still open:\n- src/order.ts:3 [octocat] Use it.',
    )
  })

  it('lists who still requests changes', async () => {
    expect(await reportFor({ changesRequestedBy: ['octocat', 'hubot'] })).toContain(
      'These reviewers still request changes: octocat, hubot',
    )
  })

  it('reports only the verdicts of a review without a run', async () => {
    expect(await reportFor({ kind: 'reviewed' })).toBe(
      '[dev-workflow-v3] The review has finished.\n\nVerdicts:\n- code-review: APPROVED\n- task-check: DID_NOT_RUN',
    )
  })
})
