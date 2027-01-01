import { describe, expect, it } from 'vitest'
import { RepositoryInstructions } from '@living-architecture/dev-workflow-v3-domain-model'
import { OpenPullRequestForReview } from './open-pull-request-for-review'
import { pullRequestDetails } from './__fixtures__/pull-request-test-fixtures'

const input = {
  pullRequestNumber: 600,
  worktreesDirectory: '/worktrees',
  runId: 'pull-request-600',
}

function commandFor(isFromFork: boolean) {
  const calls: unknown[] = []
  const command = new OpenPullRequestForReview(
    async () => ({ ...pullRequestDetails, isFromFork }),
    async (request) => {
      calls.push(request)
    },
    async (request) => {
      calls.push(request)
    },
  )
  return { calls, command }
}

const added = {
  worktreePath: '/worktrees/pull-request-600-at-0123456789ab',
  pullRequestNumber: 600,
  commitSha: '0123456789abcdef',
}

describe('OpenPullRequestForReview', () => {
  it('checks out the head commit of the pull request', async () => {
    const { calls, command } = commandFor(false)

    await command.execute(input)

    expect(calls).toStrictEqual([added])
  })

  it('takes the instructions of this repository after it checked out a fork', async () => {
    const { calls, command } = commandFor(true)

    await command.execute(input)

    expect(calls).toStrictEqual([
      added,
      {
        worktreePath: added.worktreePath,
        fileNames: RepositoryInstructions.singleton().fileNames(),
        folders: RepositoryInstructions.singleton().folders(),
      },
    ])
  })

  it('returns what the reviewers need to know about the pull request', async () => {
    const { command } = commandFor(false)

    expect(await command.execute(input)).toStrictEqual({
      title: pullRequestDetails.title,
      body: pullRequestDetails.body,
      url: pullRequestDetails.url,
      linkedIssues: pullRequestDetails.linkedIssues,
      branch: 'issue-455-guard',
      baseBranch: 'main',
      isFromFork: false,
      commitSha: '0123456789abcdef',
      worktreePath: '/worktrees/pull-request-600-at-0123456789ab',
    })
  })
})
