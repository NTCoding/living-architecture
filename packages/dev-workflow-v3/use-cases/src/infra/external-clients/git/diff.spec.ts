import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { clonedRepository, commitFile, git, runCommand } from './__fixtures__/git-test-fixtures'
import { findGitMergeBase, readGitChangedFiles, readGitDiff } from './diff'

describe('readGitDiff', () => {
  it('shows the changes between 2 commits', async () => {
    const { checkout, firstCommit } = await clonedRepository()
    const to = await commitFile(checkout, 'second.txt')

    expect(
      await readGitDiff(runCommand, { worktreePath: checkout, from: firstCommit, to }),
    ).toContain('+The content of second.txt.')
  })
})

describe('readGitChangedFiles', () => {
  it('counts the lines of every changed file', async () => {
    const { checkout, firstCommit } = await clonedRepository()
    await git(checkout, 'mv', 'first.txt', 'renamed.txt')
    const to = await commitFile(checkout, 'second.txt')

    expect(
      await readGitChangedFiles(runCommand, { worktreePath: checkout, from: firstCommit, to }),
    ).toStrictEqual([
      { path: 'first.txt', addedLines: 0, removedLines: 1 },
      { path: 'renamed.txt', addedLines: 1, removedLines: 0 },
      { path: 'second.txt', addedLines: 1, removedLines: 0 },
    ])
  })

  it('counts no lines of a binary file', async () => {
    const { checkout, firstCommit } = await clonedRepository()
    await writeFile(path.join(checkout, 'logo.png'), Buffer.from([0, 1, 2]))
    await git(checkout, 'add', 'logo.png')
    const to = await commitFile(checkout, 'second.txt')

    const [logo] = await readGitChangedFiles(runCommand, {
      worktreePath: checkout,
      from: firstCommit,
      to,
    })

    expect(logo).toStrictEqual({ path: 'logo.png', addedLines: 0, removedLines: 0 })
  })
})

describe('findGitMergeBase', () => {
  it.each([null, 'main'])('finds where the branch left %s', async (baseBranch) => {
    const { checkout, colleague, firstCommit } = await clonedRepository()
    await git(checkout, 'switch', '-c', 'feature')
    const commitSha = await commitFile(checkout, 'feature.txt')
    await commitFile(colleague, 'later.txt')
    await git(colleague, 'push', 'origin', 'main')

    expect(
      await findGitMergeBase(runCommand, { worktreePath: checkout, commitSha, baseBranch }),
    ).toBe(firstCommit)
  })

  it('knows that the branch took the newest commit of the other one', async () => {
    const { checkout, colleague } = await clonedRepository()
    await git(checkout, 'switch', '-c', 'feature')
    await commitFile(checkout, 'feature.txt')
    const newest = await commitFile(colleague, 'later.txt')
    await git(colleague, 'push', 'origin', 'main')
    await git(checkout, 'fetch', 'origin')
    await git(checkout, 'merge', 'origin/main')
    const commitSha = await git(checkout, 'rev-parse', 'HEAD')

    expect(
      await findGitMergeBase(runCommand, { worktreePath: checkout, commitSha, baseBranch: null }),
    ).toBe(newest)
  })
})
