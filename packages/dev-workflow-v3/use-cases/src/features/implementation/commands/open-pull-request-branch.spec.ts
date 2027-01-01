import { describe, expect, it } from 'vitest'
import { OpenPullRequestBranch } from './open-pull-request-branch'
import { pullRequestDetails } from './__fixtures__/pull-request-test-fixtures'

const input = {
  pullRequestNumber: 600,
  worktreesDirectory: '/worktrees',
  runId: 'pull-request-600-2',
}

function commandWith(overrides: {
  readonly details?: Partial<typeof pullRequestDetails>
  readonly checkedOutAt?: string
  readonly clean?: boolean
}) {
  const added: unknown[] = []
  const notices: string[] = []
  const command = new OpenPullRequestBranch(
    async () => ({ ...pullRequestDetails, ...overrides.details }),
    async () => ({
      commitSha: 'fedcba9876543210',
      checkedOutAt: overrides.checkedOutAt ?? null,
      clean: overrides.clean ?? true,
      ahead: 0,
    }),
    async (request) => {
      added.push(request)
    },
    (notice) => {
      notices.push(notice)
    },
  )
  return { command, added, notices }
}

describe('OpenPullRequestBranch', () => {
  it('adds a worktree for the run at the newest commit on GitHub', async () => {
    const { command, added } = commandWith({})

    await command.execute(input)

    expect(added).toStrictEqual([
      { worktreePath: '/worktrees/pull-request-600-2', from: 'fedcba9876543210' },
    ])
  })

  it('stays out of the checkout of a person who has the branch', async () => {
    const { command } = commandWith({ checkedOutAt: '/checkout', clean: false })

    expect((await command.execute(input)).worktreePath).toBe('/worktrees/pull-request-600-2')
  })

  it('returns the pull request with its branch and its commit', async () => {
    const { command } = commandWith({})

    expect(await command.execute(input)).toStrictEqual({
      title: pullRequestDetails.title,
      body: pullRequestDetails.body,
      url: pullRequestDetails.url,
      linkedIssues: pullRequestDetails.linkedIssues,
      branch: 'issue-455-guard',
      baseBranch: 'main',
      isFromFork: false,
      commitSha: 'fedcba9876543210',
      worktreePath: '/worktrees/pull-request-600-2',
    })
  })

  it('tells the person which changes the run does not contain', async () => {
    const { command, notices } = commandWith({ checkedOutAt: '/checkout', clean: false })

    await command.execute(input)

    expect(notices).toStrictEqual([
      "The run works on the branch issue-455-guard as it is on GitHub. It doesn't contain the uncommitted changes at /checkout.",
    ])
  })

  it('says nothing when the person has no changes of their own', async () => {
    const { command, notices } = commandWith({})

    await command.execute(input)

    expect(notices).toStrictEqual([])
  })

  it('refuses a pull request from a fork before it adds a worktree', async () => {
    const { command, added } = commandWith({ details: { isFromFork: true } })

    await command.execute(input).catch(() => null)

    expect(added).toStrictEqual([])
  })

  it('explains why it refuses a pull request from a fork', async () => {
    const { command } = commandWith({ details: { isFromFork: true } })

    await expect(command.execute(input)).rejects.toThrow('comes from a fork')
  })
})
