import { describe, expect, it } from 'vitest'
import { PrepareBranch } from './prepare-branch'
import { issue } from './__fixtures__/command-test-fixtures'

type PreparedWorktree = {
  readonly worktreePath: string
  readonly branch: string
  readonly from: string
}

function prepareFrom(checkout: { readonly clean: boolean }) {
  const prepared: PreparedWorktree[] = []
  const command = new PrepareBranch(
    async (branch) => ({
      defaultBranch: 'main',
      checkout: { ...checkout, branch: 'main', fromDefault: { ahead: 0, behind: 0 } },
      target: { branch, fromDefault: null, checkedOutAt: null },
    }),
    async (request) => {
      prepared.push(request)
    },
  )
  return { command, prepared }
}

const worktree = {
  worktreePath: '/worktrees/issue-455-add-a-review-cycle',
  branch: 'issue-455-add-a-review-cycle',
}

describe('PrepareBranch', () => {
  it('derives the branch and the worktree from the issue title', async () => {
    const { command } = prepareFrom({ clean: true })

    expect(await command.execute({ ...issue, attempt: 1 })).toStrictEqual(worktree)
  })

  it('starts the branch at the default branch of the remote', async () => {
    const { command, prepared } = prepareFrom({ clean: true })

    await command.execute({ ...issue, attempt: 1 })

    expect(prepared).toStrictEqual([{ ...worktree, from: 'origin/main' }])
  })

  it('refuses a checkout with uncommitted changes', async () => {
    const { command } = prepareFrom({ clean: false })

    await expect(command.execute(issue)).rejects.toThrow('This checkout has uncommitted changes.')
  })

  it('creates no worktree when it refuses to start', async () => {
    const { command, prepared } = prepareFrom({ clean: false })

    await command.execute(issue).catch(() => null)

    expect(prepared).toStrictEqual([])
  })
})
