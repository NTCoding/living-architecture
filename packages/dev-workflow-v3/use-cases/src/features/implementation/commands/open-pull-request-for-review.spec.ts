import { describe, expect, it } from 'vitest'
import { OpenPullRequestForReview } from './open-pull-request-for-review'
import { pullRequestDetails } from './__fixtures__/pull-request-test-fixtures'

describe('OpenPullRequestForReview', () => {
  it('checks out the head commit of the pull request', async () => {
    const added: unknown[] = []
    const command = new OpenPullRequestForReview(
      async () => pullRequestDetails,
      async (request) => {
        added.push(request)
      },
    )

    await command.execute({ pullRequestNumber: 600, worktreesDirectory: '/worktrees' })

    expect(added).toStrictEqual([
      {
        worktreePath: '/worktrees/pull-request-600-at-0123456789ab',
        pullRequestNumber: 600,
        commitSha: '0123456789abcdef',
      },
    ])
  })

  it('returns what the reviewers need to know about the pull request', async () => {
    const command = new OpenPullRequestForReview(
      async () => pullRequestDetails,
      async () => undefined,
    )

    expect(
      await command.execute({ pullRequestNumber: 600, worktreesDirectory: '/worktrees' }),
    ).toStrictEqual({
      title: pullRequestDetails.title,
      body: pullRequestDetails.body,
      url: pullRequestDetails.url,
      linkedIssues: pullRequestDetails.linkedIssues,
      branch: 'issue-455-guard',
      commitSha: '0123456789abcdef',
      worktreePath: '/worktrees/pull-request-600-at-0123456789ab',
    })
  })
})
