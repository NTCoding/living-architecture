import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { clonedRepository, commitFile, git, runCommand } from './__fixtures__/git-test-fixtures'
import { readGitCommittedWork } from './committed-work'

async function workIn(checkout: string, from: string | null) {
  return await readGitCommittedWork(runCommand, {
    repositoryPath: checkout,
    worktreePath: checkout,
    from,
  })
}

describe('readGitCommittedWork', () => {
  it('describes a commit on top of the default branch', async () => {
    const { checkout } = await clonedRepository()
    const sha = await commitFile(checkout, 'work.txt')

    expect(await workIn(checkout, null)).toStrictEqual({
      clean: true,
      hasCommit: true,
      sha,
      status: '',
      changedFiles: ['work.txt'],
    })
  })

  it('finds no commit when the branch only has the commit it was asked about', async () => {
    const { checkout } = await clonedRepository()
    const reviewed = await commitFile(checkout, 'work.txt')

    expect((await workIn(checkout, reviewed)).hasCommit).toBe(false)
  })

  it('leaves out what changed on the default branch in the meantime', async () => {
    const { checkout, colleague } = await clonedRepository()
    await commitFile(checkout, 'work.txt')
    await commitFile(colleague, 'other.txt')
    await git(colleague, 'push', 'origin', 'main')
    await git(checkout, 'fetch', 'origin')

    expect((await workIn(checkout, null)).changedFiles).toStrictEqual(['work.txt'])
  })

  it('describes the changes that are not committed yet', async () => {
    const { checkout } = await clonedRepository()
    await writeFile(path.join(checkout, 'draft.txt'), 'Not committed.')

    expect(await workIn(checkout, null)).toMatchObject({ clean: false, status: '?? draft.txt' })
  })

  it('returns no commit when the branch has none yet', async () => {
    const work = await readGitCommittedWork(
      async ({ arguments: [command] }) => ({
        stdout: '',
        stderr: '',
        exitCode: command === 'rev-parse' ? 128 : 0,
      }),
      { repositoryPath: '/repo', worktreePath: '/worktree', from: null },
    )

    expect(work.sha).toBe('')
  })
})
