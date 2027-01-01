import { describe, expect, it } from 'vitest'
import { clonedRepository, commitFile, git, runCommand } from './__fixtures__/git-test-fixtures'
import { pushGitHead, requireGitCommitOnRemote } from './push'

const branch = 'issue-455-guard'

async function worktreeWithoutBranch() {
  const { checkout, colleague, remote } = await clonedRepository()
  await git(colleague, 'push', 'origin', `main:${branch}`)
  await git(checkout, 'switch', '--detach')
  const commitSha = await commitFile(checkout, 'work.txt')
  return { worktreePath: checkout, colleague, remote, commitSha }
}

async function withForeignCommit() {
  const repository = await worktreeWithoutBranch()
  await commitFile(repository.colleague, 'other.txt')
  await git(repository.colleague, 'push', 'origin', `main:${branch}`)
  return repository
}

describe('pushGitHead', () => {
  it('pushes the commit of a worktree without a branch', async () => {
    const { worktreePath, remote, commitSha } = await worktreeWithoutBranch()

    await pushGitHead(runCommand, { worktreePath, branch })

    expect(await git(remote, 'rev-parse', branch)).toBe(commitSha)
  })

  it('explains that the remote rejected the push when somebody else pushed first', async () => {
    const { worktreePath } = await withForeignCommit()

    await expect(pushGitHead(runCommand, { worktreePath, branch })).rejects.toThrow(
      /The remote rejected the push to the branch issue-455-guard: ! \[rejected\].+\nSomebody else may have pushed to the branch\. The commits of this run are still in /,
    )
  })

  it('keeps the commits of somebody else on the remote', async () => {
    const { worktreePath, colleague, remote } = await withForeignCommit()

    await pushGitHead(runCommand, { worktreePath, branch }).catch(() => null)

    expect(await git(remote, 'rev-parse', branch)).toBe(await git(colleague, 'rev-parse', 'HEAD'))
  })

  it('fails with the message of git when the push never reaches the remote', async () => {
    const { worktreePath } = await worktreeWithoutBranch()
    await git(worktreePath, 'remote', 'set-url', 'origin', '/nowhere')

    await expect(pushGitHead(runCommand, { worktreePath, branch })).rejects.toThrow(
      'does not appear to be a git repository',
    )
  })
})

describe('requireGitCommitOnRemote', () => {
  it('accepts a commit that the remote branch contains', async () => {
    const { worktreePath, commitSha } = await worktreeWithoutBranch()
    await pushGitHead(runCommand, { worktreePath, branch })

    await expect(
      requireGitCommitOnRemote(runCommand, { worktreePath, branch, commitSha }),
    ).resolves.toBeUndefined()
  })

  it('throws when nobody pushed the commit', async () => {
    const { worktreePath, commitSha } = await worktreeWithoutBranch()

    await expect(
      requireGitCommitOnRemote(runCommand, { worktreePath, branch, commitSha }),
    ).rejects.toThrow(`The branch issue-455-guard on the remote doesn't contain ${commitSha}.`)
  })
})
