import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../../../../infra/external-clients/process/__fixtures__/command-test-fixtures'
import { prepareWorktreeWithGit } from './prepare-worktree'

describe('prepareWorktreeWithGit', () => {
  it('adds the worktree from the repository', async () => {
    const runCommand = fakeCommands([
      { stdout: '', stderr: '', exitCode: 1 },
      { stdout: '', stderr: '', exitCode: 0 },
      { stdout: 'aaa111\n', stderr: '', exitCode: 0 },
      { stdout: 'aaa111\n', stderr: '', exitCode: 0 },
    ])

    await prepareWorktreeWithGit({ runCommand, repositoryPath: '/repo' })({
      worktreePath: '/worktrees/issue-455-guard',
      branch: 'issue-455-guard',
      from: 'origin/main',
    })

    expect(runCommand.requests[1]).toStrictEqual({
      command: 'git',
      arguments: [
        'worktree',
        'add',
        '--no-track',
        '-b',
        'issue-455-guard',
        '/worktrees/issue-455-guard',
        'origin/main',
      ],
      workingDirectory: '/repo',
    })
  })
})
