import { describe, expect, it } from 'vitest'
import { PrepareBranch } from './prepare-branch'
import { issue } from './__fixtures__/command-test-fixtures'

type PreparedWorktree = {
  readonly worktreePath: string
  readonly branch: string
  readonly from: string
}

function prepareFrom(
  state: { readonly clean?: boolean; readonly checkedOutAt?: string | null } = {},
) {
  const { clean = true, checkedOutAt = null } = state
  const prepared: PreparedWorktree[] = []
  const notices: string[] = []
  const looked: unknown[] = []
  const command = new PrepareBranch(
    async (wanted) => {
      looked.push(wanted)
      return {
        defaultBranch: 'main',
        checkout: { clean, fromDefault: { ahead: 0, behind: 0 } },
        target: { branch: wanted.branch, fromDefault: null, checkedOutAt, isUnused: false },
      }
    },
    async (request) => {
      prepared.push(request)
    },
    (notice) => {
      notices.push(notice)
    },
  )
  return { command, prepared, notices, looked }
}

const worktree = {
  worktreePath: '/worktrees/issue-455-add-a-review-cycle',
  branch: 'issue-455-add-a-review-cycle',
}

describe('PrepareBranch', () => {
  it('derives the branch and the worktree from the issue title', async () => {
    const { command } = prepareFrom()

    expect(await command.execute({ ...issue, attempt: 1 })).toStrictEqual(worktree)
  })

  it('looks for the branch at the path of its worktree', async () => {
    const { command, looked } = prepareFrom()

    await command.execute({ ...issue, attempt: 1 })

    expect(looked).toStrictEqual([worktree])
  })

  it('starts the branch at the default branch of the remote', async () => {
    const { command, prepared } = prepareFrom()

    await command.execute({ ...issue, attempt: 1 })

    expect(prepared).toStrictEqual([{ ...worktree, from: 'origin/main' }])
  })

  it('says nothing about a clean checkout', async () => {
    const { command, notices } = prepareFrom()

    await command.execute({ ...issue, attempt: 1 })

    expect(notices).toStrictEqual([])
  })

  describe('when the checkout has uncommitted changes', () => {
    it('starts the branch all the same', async () => {
      const { command, prepared } = prepareFrom({ clean: false })

      await command.execute({ ...issue, attempt: 1 })

      expect(prepared).toStrictEqual([{ ...worktree, from: 'origin/main' }])
    })

    it('tells the person that the run does not contain them', async () => {
      const { command, notices } = prepareFrom({ clean: false })

      await command.execute({ ...issue, attempt: 1 })

      expect(notices).toStrictEqual([
        "The run starts from origin/main. It doesn't contain the uncommitted changes in this checkout.",
      ])
    })
  })

  describe('when the branch is checked out somewhere else', () => {
    const elsewhere = { clean: false, checkedOutAt: '/other/worktree' }

    it('refuses to start', async () => {
      await expect(prepareFrom(elsewhere).command.execute(issue)).rejects.toThrow(
        'already checked out at /other/worktree',
      )
    })

    it('creates no worktree', async () => {
      const { command, prepared } = prepareFrom(elsewhere)

      await command.execute(issue).catch(() => null)

      expect(prepared).toStrictEqual([])
    })
  })
})
