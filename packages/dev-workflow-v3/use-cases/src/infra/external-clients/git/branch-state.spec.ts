import { rm, writeFile } from 'node:fs/promises'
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
  async function stateOf(repositoryPath: string, worktreePath = '/nowhere') {
    return await readGitBranchState(runCommand, { repositoryPath, branch, worktreePath })
  }

  async function withWorktree() {
    const { checkout, folder } = await clonedRepository()
    const worktree = path.join(folder, 'worktree')
    await git(checkout, 'worktree', 'add', '-b', branch, worktree)
    return { checkout, worktree }
  }

  it('describes a fresh checkout without the branch', async () => {
    const { checkout } = await clonedRepository()

    expect(await stateOf(checkout)).toStrictEqual({
      defaultBranch: 'main',
      checkout: { clean: true, fromDefault: { ahead: 0, behind: 0 } },
      target: { branch, fromDefault: null, checkedOutAt: null, isUnused: false },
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
    const { checkout, worktree } = await withWorktree()

    expect((await stateOf(checkout)).target.checkedOutAt).toBe(worktree)
  })

  it('knows that the wanted worktree is unused when it has no changes', async () => {
    const { checkout, worktree } = await withWorktree()

    expect((await stateOf(checkout, worktree)).target.isUnused).toBe(true)
  })

  it('knows that the wanted worktree is in use when it has changes', async () => {
    const { checkout, worktree } = await withWorktree()
    await writeFile(path.join(worktree, 'draft.txt'), 'Not committed.')

    expect((await stateOf(checkout, worktree)).target.isUnused).toBe(false)
  })

  it('knows that the wanted worktree is in use when it has commits', async () => {
    const { checkout, worktree } = await withWorktree()
    await commitFile(worktree, 'work.txt')

    expect((await stateOf(checkout, worktree)).target.isUnused).toBe(false)
  })

  it('knows that the wanted worktree is unused when nobody finished it', async () => {
    const { checkout, worktree } = await withWorktree()
    await git(
      checkout,
      'worktree',
      'lock',
      '--reason',
      'The software factory is still making this worktree.',
      worktree,
    )
    await rm(path.join(worktree, 'first.txt'))

    expect((await stateOf(checkout, worktree)).target.isUnused).toBe(true)
  })

  it('does not call a worktree somewhere else unused', async () => {
    const { checkout } = await withWorktree()

    expect((await stateOf(checkout, '/wanted')).target.isUnused).toBe(false)
  })
})

describe('readGitBranchCheckout', () => {
  async function pushedBranch() {
    const repository = await clonedRepository()
    await git(repository.colleague, 'switch', '-c', branch)
    const commitSha = await commitFile(repository.colleague, 'work.txt')
    await git(repository.colleague, 'push', 'origin', branch)
    return { ...repository, commitSha }
  }

  async function checkoutOf(repositoryPath: string) {
    return await readGitBranchCheckout(runCommand, { repositoryPath, branch })
  }

  it('describes a branch without a local copy', async () => {
    const { checkout, commitSha } = await pushedBranch()

    expect(await checkoutOf(checkout)).toStrictEqual({
      commitSha,
      checkedOutAt: null,
      clean: true,
      ahead: 0,
    })
  })

  it('finds uncommitted work in the worktree of the branch', async () => {
    const { checkout, folder, commitSha } = await pushedBranch()
    const worktree = path.join(folder, 'worktree')
    await git(checkout, 'fetch', 'origin')
    await git(checkout, 'worktree', 'add', worktree, branch)
    await writeFile(path.join(worktree, 'draft.txt'), 'Not committed.')

    expect(await checkoutOf(checkout)).toStrictEqual({
      commitSha,
      checkedOutAt: worktree,
      clean: false,
      ahead: 0,
    })
  })

  it('counts the commits that nobody pushed', async () => {
    const { checkout } = await pushedBranch()
    await git(checkout, 'fetch', 'origin')
    await git(checkout, 'switch', branch)
    await commitFile(checkout, 'mine.txt')

    expect((await checkoutOf(checkout)).ahead).toBe(1)
  })

  it('returns the newest commit on the remote when nobody pulled it', async () => {
    const { checkout, colleague } = await pushedBranch()
    await git(checkout, 'fetch', 'origin')
    await git(checkout, 'branch', branch, `origin/${branch}`)
    const newest = await commitFile(colleague, 'more.txt')
    await git(colleague, 'push', 'origin', branch)

    expect((await checkoutOf(checkout)).commitSha).toBe(newest)
  })
})
