import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { clonedRepository, commitFile, git, runCommand } from './__fixtures__/git-test-fixtures'
import { addGitPullRequestWorktree, addGitWorktree, readGitChangesSince } from './worktree'

const branch = 'issue-455-guard'

describe('addGitWorktree', () => {
  it('starts a new branch at the given commit', async () => {
    const { checkout, folder, firstCommit } = await clonedRepository()
    const worktreePath = path.join(folder, 'worktree')

    await addGitWorktree(runCommand, {
      repositoryPath: checkout,
      worktreePath,
      branch,
      from: 'origin/main',
    })

    expect([
      await git(worktreePath, 'branch', '--show-current'),
      await git(worktreePath, 'rev-parse', 'HEAD'),
    ]).toStrictEqual([branch, firstCommit])
  })

  it('does not track the branch it starts from', async () => {
    const { checkout, folder } = await clonedRepository()
    const worktreePath = path.join(folder, 'worktree')

    await addGitWorktree(runCommand, {
      repositoryPath: checkout,
      worktreePath,
      branch,
      from: 'origin/main',
    })

    expect(await git(checkout, 'config', `branch.${branch}.merge`)).toBe('')
  })

  it('moves an existing branch forward to the given commit', async () => {
    const { checkout, colleague, folder } = await clonedRepository()
    const worktreePath = path.join(folder, 'worktree')
    await git(checkout, 'branch', branch)
    const pushed = await commitFile(colleague, 'second.txt')
    await git(colleague, 'push', 'origin', 'main')
    await git(checkout, 'fetch', 'origin')

    await addGitWorktree(runCommand, {
      repositoryPath: checkout,
      worktreePath,
      branch,
      from: 'origin/main',
    })

    expect(await git(worktreePath, 'rev-parse', 'HEAD')).toBe(pushed)
  })

  it('fails when an existing branch has commits of its own', async () => {
    const { checkout, folder } = await clonedRepository()
    await git(checkout, 'switch', '-c', branch)
    await commitFile(checkout, 'mine.txt')
    await git(checkout, 'switch', 'main')

    await expect(
      addGitWorktree(runCommand, {
        repositoryPath: checkout,
        worktreePath: path.join(folder, 'worktree'),
        branch,
        from: 'origin/main',
      }),
    ).rejects.toThrow('non-fast-forward')
  })

  it('fails when the worktree is not at the given commit', async () => {
    const answers = ['', '', 'aaa111\n', 'bbb222\n']
    const commands: string[] = []

    await expect(
      addGitWorktree(
        async (request) => {
          commands.push(request.command)
          return { stdout: answers[commands.length - 1] ?? 'nothing', stderr: '', exitCode: 0 }
        },
        { repositoryPath: '/repo', worktreePath: '/worktree', branch, from: 'origin/main' },
      ),
    ).rejects.toThrow('Expected the new worktree at')
  })
})

describe('addGitPullRequestWorktree', () => {
  async function openedPullRequest() {
    const repository = await clonedRepository()
    await git(repository.colleague, 'switch', '-c', branch)
    const commitSha = await commitFile(repository.colleague, 'work.txt')
    await git(repository.colleague, 'push', 'origin', `${branch}:refs/pull/600/head`)
    const request = {
      repositoryPath: repository.checkout,
      worktreePath: path.join(repository.folder, 'review'),
      pullRequestNumber: 600,
      commitSha,
    }
    await addGitPullRequestWorktree(runCommand, request)
    return request
  }

  it('checks out the head of the pull request', async () => {
    const { worktreePath, commitSha } = await openedPullRequest()

    expect(await git(worktreePath, 'rev-parse', 'HEAD')).toBe(commitSha)
  })

  it('has no branch', async () => {
    const { worktreePath } = await openedPullRequest()

    expect(await git(worktreePath, 'branch', '--show-current')).toBe('')
  })

  it('reuses the worktree of an earlier review', async () => {
    const request = await openedPullRequest()

    await expect(addGitPullRequestWorktree(runCommand, request)).resolves.toBeUndefined()
  })
})

describe('readGitChangesSince', () => {
  it('returns only the changes after the commit', async () => {
    const { checkout, firstCommit } = await clonedRepository()
    await commitFile(checkout, 'second.txt')

    const diff = await readGitChangesSince(runCommand, {
      worktreePath: checkout,
      commitSha: firstCommit,
    })

    expect(diff.match(/^diff --git .+$/gm)).toStrictEqual(['diff --git a/second.txt b/second.txt'])
  })
})
