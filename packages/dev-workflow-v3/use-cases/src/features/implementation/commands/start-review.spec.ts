import { describe, expect, it } from 'vitest'
import { StartReview } from './start-review'
import { recordedPullRequest } from './__fixtures__/feedback-test-fixtures'

const request = {
  pullRequestNumber: 600,
  reviewers: ['code-review', 'task-check'],
  linkedIssues: 1,
}

async function startedWith(overrides: Partial<typeof request> = {}) {
  const pullRequest = recordedPullRequest()
  const result = await new StartReview(pullRequest.commentOnPullRequest).execute({
    ...request,
    ...overrides,
  })
  return { written: pullRequest.written, result }
}

describe('StartReview', () => {
  it('returns the reviewers that start', async () => {
    const { result } = await startedWith()

    expect(result.reviewers).toStrictEqual(['code-review', 'task-check'])
  })

  it('shows on the pull request who starts', async () => {
    const { written } = await startedWith()

    expect(written).toStrictEqual([
      'comment: [dev-workflow-v3] Code review started via manual trigger.\n\nAgents started:\n- code-review\n- task-check\n\nAgents not started:\n- None',
    ])
  })

  it('leaves out task-check when no issue is linked', async () => {
    const { result } = await startedWith({ linkedIssues: 0 })

    expect(result.reviewers).toStrictEqual(['code-review'])
  })

  it('shows on the pull request why a reviewer does not start', async () => {
    const { written } = await startedWith({ linkedIssues: 0 })

    expect(written).toStrictEqual([
      expect.stringContaining('Agents not started:\n- task-check: no linked issue'),
    ])
  })
})
