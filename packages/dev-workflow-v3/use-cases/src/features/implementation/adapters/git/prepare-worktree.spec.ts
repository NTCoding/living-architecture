import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  clonedRepository,
  git,
  runCommand,
} from '../../../../infra/external-clients/git/__fixtures__/git-test-fixtures'
import { prepareWorktreeWithGit } from './prepare-worktree'

describe('prepareWorktreeWithGit', () => {
  it('adds the worktree from the repository', async () => {
    const { checkout, folder } = await clonedRepository()
    const worktreePath = path.join(folder, 'worktree')

    await prepareWorktreeWithGit({ runCommand, repositoryPath: checkout })({
      worktreePath,
      branch: 'issue-455-guard',
      from: 'origin/main',
    })

    expect(await git(worktreePath, 'branch', '--show-current')).toBe('issue-455-guard')
  })
})
