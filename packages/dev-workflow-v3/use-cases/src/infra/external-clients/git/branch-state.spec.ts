import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { clonedRepository, commitFile, git, runCommand } from './__fixtures__/git-test-fixtures'
import { fetchGitDefaultBranch, readGitBranchCheckout, readGitBranchState } from './branch-state'

const branch = 'issue-455-guard'

describe('fetchGitDefaultBranch', () => {
  it('returns the default branch of the remote', async () => {
    const { checkout } = await clonedRepository()

    expect(await fetchGitDefaultBranch(runCommand, checkout)).toBe('main')
  })

  it('fetches what a colleague pushed', async () => {
    const { checkout, colleague } = await clonedRepository()
    const pushed = await commitFile(colleague, 'second.txt')
    await git(colleague, 'push', 'origin', 'main')

    await fetchGitDefaultBranch(runCommand, checkout)

    expect(await git(checkout, 'rev-parse', 'origin/main')).toBe(pushed)
  })

  it('follows the remote to another default branch', async () => {
    const { checkout, colleague, remote } = await clonedRepository()
    await git(colleague, 'push', 'origin', 'main:trunk')
    await git(remote, 'symbolic-ref', 'HEAD', 'refs/heads/trunk')

    await fetchGitDefaultBranch(runCommand, checkout)

    expect(await git(checkout, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD')).toBe(
      'origin/trunk',
    )
  })

  it('fails when the remote is empty', async () => {
    const { folder } = await clonedRepository()
    await git(folder, 'init', '--bare', 'empty.git')
    await git(folder, 'clone', 'empty.git', 'nothing')

    await expect(fetchGitDefaultBranch(runCommand, path.join(folder, 'nothing'))).rejects.toThrow(
      'The remote origin has no default branch.',
    )
  })
})

describe('readGitBranchState', () => {
  async function stateOf(repositoryPath: string) {
    return await readGitBranchState(runCommand, { repositoryPath, branch })
  }

  it('describes a fresh checkout without the branch', async () => {
    const { checkout } = await clonedRepository()

    expect(await stateOf(checkout)).toStrictEqual({
      defaultBranch: 'main',
      checkout: { clean: true, fromDefault: { ahead: 0, behind: 0 } },
      target: { branch, fromDefault: null, checkedOutAt: null },
    })
  })

  it('finds an uncommitted file', async () => {
    const { checkout } = await clonedRepository()
    await writeFile(path.join(checkout, 'draft.txt'), 'Not committed.')

    expect((await stateOf(checkout)).checkout.clean).toBe(false)
  })

  it('describes a checkout on a detached HEAD', async () => {
    const { checkout } = await clonedRepository()
    await git(checkout, 'switch', '--detach')

    expect((await stateOf(checkout)).checkout).toStrictEqual({
      clean: true,
      fromDefault: { ahead: 0, behind: 0 },
    })
  })

  it('counts the commits that the checkout has on its own', async () => {
    const { checkout } = await clonedRepository()
    await commitFile(checkout, 'mine.txt')

    expect((await stateOf(checkout)).checkout.fromDefault).toStrictEqual({ ahead: 1, behind: 0 })
  })

  it('finds a branch that only the remote has', async () => {
    const { checkout, colleague } = await clonedRepository()
    await git(colleague, 'switch', '-c', branch)
    await commitFile(colleague, 'work.txt')
    await git(colleague, 'push', 'origin', branch)

    expect((await stateOf(checkout)).target.fromDefault).toStrictEqual({ ahead: 1, behind: 0 })
  })

  it('finds a local branch that is behind the default branch', async () => {
    const { checkout, colleague } = await clonedRepository()
    await git(checkout, 'branch', branch)
    await commitFile(colleague, 'second.txt')
    await git(colleague, 'push', 'origin', 'main')

    expect((await stateOf(checkout)).target.fromDefault).toStrictEqual({ ahead: 0, behind: 1 })
  })

  it('finds the worktree that has the branch', async () => {
    const { checkout, folder } = await clonedRepository()
    const worktree = path.join(folder, 'worktree')
    await git(checkout, 'worktree', 'add', '-b', branch, worktree)

    expect((await stateOf(checkout)).target.checkedOutAt).toBe(worktree)
  })
})

describe('readGitBranchCheckout', () => {
  async function pushedBranch() {
    const repository = await clonedRepository()
    await git(repository.colleague, 'switch', '-c', branch)
    await commitFile(repository.colleague, 'work.txt')
    await git(repository.colleague, 'push', 'origin', branch)
    return repository
  }

  async function checkoutOf(repositoryPath: string) {
    return await readGitBranchCheckout(runCommand, { repositoryPath, branch })
  }

  it('describes a branch without a local copy', async () => {
    const { checkout } = await pushedBranch()

    expect(await checkoutOf(checkout)).toStrictEqual({
      checkedOutAt: null,
      clean: true,
      ahead: 0,
      behind: 0,
    })
  })

  it('finds uncommitted work in the worktree of the branch', async () => {
    const { checkout, folder } = await pushedBranch()
    const worktree = path.join(folder, 'worktree')
    await git(checkout, 'fetch', 'origin')
    await git(checkout, 'worktree', 'add', worktree, branch)
    await writeFile(path.join(worktree, 'draft.txt'), 'Not committed.')

    expect(await checkoutOf(checkout)).toStrictEqual({
      checkedOutAt: worktree,
      clean: false,
      ahead: 0,
      behind: 0,
    })
  })

  it('counts the commits that nobody pulled', async () => {
    const { checkout, colleague } = await pushedBranch()
    await git(checkout, 'fetch', 'origin')
    await git(checkout, 'branch', branch, `origin/${branch}`)
    await commitFile(colleague, 'more.txt')
    await git(colleague, 'push', 'origin', branch)

    expect((await checkoutOf(checkout)).behind).toBe(1)
  })
})
