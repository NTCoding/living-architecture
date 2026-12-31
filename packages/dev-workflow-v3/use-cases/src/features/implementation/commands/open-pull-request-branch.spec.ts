import { describe, expect, it } from 'vitest'
import { OpenPullRequestBranch } from './open-pull-request-branch'
import { pullRequestDetails } from './__fixtures__/pull-request-test-fixtures'

const input = { pullRequestNumber: 600, worktreesDirectory: '/worktrees' }

function commandWith(overrides: {
  readonly details?: Partial<typeof pullRequestDetails>
  readonly checkedOutAt?: string
  readonly clean?: boolean
}) {
  const added: unknown[] = []
  const command = new OpenPullRequestBranch(
    async () => ({ ...pullRequestDetails, ...overrides.details }),
    async () => ({
      checkedOutAt: overrides.checkedOutAt ?? null,
      clean: overrides.clean ?? true,
      ahead: 0,
      behind: 0,
    }),
    async (request) => {
      added.push(request)
    },
  )
  return { command, added }
}

describe('OpenPullRequestBranch', () => {
  it('adds a worktree for a branch that nobody checked out', async () => {
    const { command, added } = commandWith({})

    await command.execute(input)

    expect(added).toStrictEqual([
      {
        worktreePath: '/worktrees/issue-455-guard',
        branch: 'issue-455-guard',
        from: 'origin/issue-455-guard',
      },
    ])
  })

  it('works in the worktree where the branch is already checked out', async () => {
    const { command, added } = commandWith({ checkedOutAt: '/checkout' })

    const opened = await command.execute(input)

    expect([opened.worktreePath, added]).toStrictEqual(['/checkout', []])
  })

  it('returns the pull request with its branch and its commit', async () => {
    const { command } = commandWith({})

    expect(await command.execute(input)).toStrictEqual({
      title: pullRequestDetails.title,
      body: pullRequestDetails.body,
      url: pullRequestDetails.url,
      linkedIssues: pullRequestDetails.linkedIssues,
      branch: 'issue-455-guard',
      commitSha: '0123456789abcdef',
      worktreePath: '/worktrees/issue-455-guard',
    })
  })

  it('refuses a pull request from a fork before it fetches the branch', async () => {
    const { command } = commandWith({ details: { isFromFork: true } })

    await expect(command.execute(input)).rejects.toThrow('comes from a fork')
  })

  it('refuses a checkout with uncommitted changes', async () => {
    const { command } = commandWith({ checkedOutAt: '/checkout', clean: false })

    await expect(command.execute(input)).rejects.toThrow('uncommitted changes at /checkout')
  })
})
