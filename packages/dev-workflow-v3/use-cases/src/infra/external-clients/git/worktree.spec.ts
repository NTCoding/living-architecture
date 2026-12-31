import { access, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { clonedRepository, commitFile, git, runCommand } from './__fixtures__/git-test-fixtures'
import {
  addGitDetachedWorktree,
  addGitPullRequestWorktree,
  addGitWorktree,
  listGitWorktrees,
  readGitChangesSince,
} from './worktree'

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
    const heads = ['aaa111', 'bbb222']

    await expect(
      addGitWorktree(
        async ({ arguments: [command] }) => ({
          stdout: command === 'rev-parse' ? (heads.shift() ?? 'no head') : '',
          stderr: '',
          exitCode: 0,
        }),
        { repositoryPath: '/repo', worktreePath: '/worktree', branch, from: 'origin/main' },
      ),
    ).rejects.toThrow('Expected the new worktree at aaa111. Got bbb222.')
  })

  it('replaces a worktree that nobody finished', async () => {
    const { checkout, folder } = await clonedRepository()
    const worktreePath = path.join(folder, 'worktree')
    const request = { repositoryPath: checkout, worktreePath, branch, from: 'origin/main' }
    await addGitWorktree(runCommand, request)
    await leaveUnfinished(checkout, worktreePath)

    await addGitWorktree(runCommand, request)

    expect(await filesIn(worktreePath)).toStrictEqual(['first.txt'])
  })

  it('replaces a worktree without changes', async () => {
    const { checkout, folder } = await clonedRepository()
    const request = {
      repositoryPath: checkout,
      worktreePath: path.join(folder, 'worktree'),
      branch,
      from: 'origin/main',
    }
    await addGitWorktree(runCommand, request)

    await expect(addGitWorktree(runCommand, request)).resolves.toBeUndefined()
  })

  it('never replaces a worktree with changes', async () => {
    const { checkout, folder } = await clonedRepository()
    const worktreePath = path.join(folder, 'worktree')
    const request = { repositoryPath: checkout, worktreePath, branch, from: 'origin/main' }
    await addGitWorktree(runCommand, request)
    await writeFile(path.join(worktreePath, 'draft.txt'), 'Not committed.')

    await expect(addGitWorktree(runCommand, request)).rejects.toThrow(
      'contains modified or untracked files',
    )
  })
})

/** What a killed process leaves behind: a locked worktree without all its files. */
async function leaveUnfinished(repositoryPath: string, worktreePath: string): Promise<void> {
  const reason = 'The software factory is still making this worktree.'
  await git(repositoryPath, 'worktree', 'lock', '--reason', reason, worktreePath)
  await rm(path.join(worktreePath, 'first.txt'))
}

async function filesIn(folder: string): Promise<readonly string[]> {
  return (await readdir(folder)).filter((name) => name !== '.git')
}

describe('listGitWorktrees', () => {
  it('returns the path and the branch of every worktree', async () => {
    const { checkout, folder } = await clonedRepository()
    const worktreePath = path.join(folder, 'worktree')
    await git(checkout, 'worktree', 'add', '--detach', worktreePath)

    expect(await listGitWorktrees(runCommand, checkout)).toStrictEqual([
      { worktreePath: checkout, branch: 'main', isComplete: true },
      { worktreePath, branch: null, isComplete: true },
    ])
  })

  it('returns a worktree without its folder as incomplete', async () => {
    const { checkout, folder } = await clonedRepository()
    const worktreePath = path.join(folder, 'worktree')
    await git(checkout, 'worktree', 'add', '--detach', worktreePath)
    await rm(worktreePath, { recursive: true })

    expect((await listGitWorktrees(runCommand, checkout))[1]?.isComplete).toBe(false)
  })
})

describe('addGitDetachedWorktree', () => {
  async function onBusyBranch() {
    const { checkout, colleague, folder } = await clonedRepository()
    await git(checkout, 'switch', '-c', branch)
    const worktreePath = path.join(folder, 'worktree')
    const request = { repositoryPath: checkout, worktreePath, from: branch }
    await addGitDetachedWorktree(runCommand, request)
    return { request, worktreePath, checkout, colleague }
  }

  it('checks out a commit whose branch is checked out somewhere else', async () => {
    const { worktreePath } = await onBusyBranch()

    expect(await filesIn(worktreePath)).toStrictEqual(['first.txt'])
  })

  it('has no branch', async () => {
    const { worktreePath } = await onBusyBranch()

    expect(await git(worktreePath, 'branch', '--show-current')).toBe('')
  })

  it('moves an existing worktree without changes to the wanted commit', async () => {
    const { request, worktreePath, checkout } = await onBusyBranch()
    const newest = await commitFile(checkout, 'second.txt')

    await addGitDetachedWorktree(runCommand, request)

    expect(await git(worktreePath, 'rev-parse', 'HEAD')).toBe(newest)
  })

  it('refuses an existing worktree with changes', async () => {
    const { request, worktreePath } = await onBusyBranch()
    await writeFile(path.join(worktreePath, 'draft.txt'), 'Not committed.')

    await expect(addGitDetachedWorktree(runCommand, request)).rejects.toThrow(
      `The worktree ${worktreePath} still has changes that nobody committed.`,
    )
  })

  it('replaces a worktree that nobody finished', async () => {
    const { request, worktreePath, checkout } = await onBusyBranch()
    await leaveUnfinished(checkout, worktreePath)

    await addGitDetachedWorktree(runCommand, request)

    expect(await filesIn(worktreePath)).toStrictEqual(['first.txt'])
  })

  it('replaces a worktree whose folder is gone', async () => {
    const { request, worktreePath } = await onBusyBranch()
    await rm(worktreePath, { recursive: true })

    await addGitDetachedWorktree(runCommand, request)

    expect(await filesIn(worktreePath)).toStrictEqual(['first.txt'])
  })

  it('runs no hook that the commit contains', async () => {
    const { checkout, colleague, folder } = await clonedRepository()
    const ranAt = path.join(folder, 'the-hook-ran')
    await mkdir(path.join(colleague, 'hooks'))
    await writeFile(path.join(colleague, 'hooks', 'post-checkout'), `#!/bin/sh\ntouch ${ranAt}\n`, {
      mode: 0o755,
    })
    await git(colleague, 'add', 'hooks')
    await git(colleague, 'commit', '-m', 'Add a hook')
    await git(colleague, 'push', 'origin', 'main')
    await git(checkout, 'fetch', 'origin')
    await git(checkout, 'config', 'core.hooksPath', 'hooks')

    await addGitDetachedWorktree(runCommand, {
      repositoryPath: checkout,
      worktreePath: path.join(folder, 'worktree'),
      from: 'origin/main',
    })

    await expect(access(ranAt)).rejects.toThrow('ENOENT')
  })
})

describe('addGitPullRequestWorktree', () => {
  it('checks out the head of the pull request', async () => {
    const { checkout, colleague, folder } = await clonedRepository()
    await git(colleague, 'switch', '-c', branch)
    const commitSha = await commitFile(colleague, 'work.txt')
    await git(colleague, 'push', 'origin', `${branch}:refs/pull/600/head`)
    const worktreePath = path.join(folder, 'review')

    await addGitPullRequestWorktree(runCommand, {
      repositoryPath: checkout,
      worktreePath,
      pullRequestNumber: 600,
      commitSha,
    })

    expect(await git(worktreePath, 'rev-parse', 'HEAD')).toBe(commitSha)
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
