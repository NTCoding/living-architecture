import { describe, expect, it } from 'vitest'
import { ReadPullRequestDiff } from './read-pull-request-diff'

const readPullRequestDiff = new ReadPullRequestDiff(
  async ({ pullRequestNumber }) => ({ diff: `diff of ${String(pullRequestNumber)}` }),
  async ({ worktreePath, commitSha }) => `changes in ${worktreePath} since ${commitSha}`,
)

const request = { pullRequestNumber: 549, worktreePath: '/worktrees/issue-455', since: null }

describe('ReadPullRequestDiff', () => {
  it('returns the diff of the whole pull request', async () => {
    expect(await readPullRequestDiff.execute(request)).toStrictEqual({ diff: 'diff of 549' })
  })

  it('returns the changes since the commit that was reviewed before', async () => {
    expect(await readPullRequestDiff.execute({ ...request, since: 'aaa111' })).toStrictEqual({
      diff: 'changes in /worktrees/issue-455 since aaa111',
    })
  })
})
