import { describe, expect, it } from 'vitest'
import { clonedRepository, commitFile, git, runCommand } from './__fixtures__/git-test-fixtures'
import { pullGitBranch } from './pull'

const branch = 'issue-455-guard'

async function branchWithCommitOfPerson() {
  const { checkout, colleague } = await clonedRepository()
  await git(checkout, 'switch', '-c', branch)
  await git(checkout, 'push', 'origin', branch)
  const commitOfPerson = await commitFile(colleague, 'fix.txt')
  await git(colleague, 'push', 'origin', `main:${branch}`)
  return { worktreePath: checkout, commitOfPerson }
}

describe('pullGitBranch', () => {
  it('brings the worktree to the commit that a person pushed', async () => {
    const { worktreePath, commitOfPerson } = await branchWithCommitOfPerson()

    await pullGitBranch(runCommand, { worktreePath, branch })

    expect(await git(worktreePath, 'rev-parse', 'HEAD')).toBe(commitOfPerson)
  })

  it('keeps the commits of the worktree when both sides have new ones', async () => {
    const { worktreePath } = await branchWithCommitOfPerson()
    const ownCommit = await commitFile(worktreePath, 'own.txt')

    await pullGitBranch(runCommand, { worktreePath, branch })

    expect(await git(worktreePath, 'rev-parse', 'HEAD')).toBe(ownCommit)
  })

  it('fails when the remote does not have the branch', async () => {
    const { checkout } = await clonedRepository()

    await expect(pullGitBranch(runCommand, { worktreePath: checkout, branch })).rejects.toThrow(
      "couldn't find remote ref",
    )
  })
})
