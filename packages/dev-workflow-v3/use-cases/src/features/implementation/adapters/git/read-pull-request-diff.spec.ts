import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../../../../infra/external-clients/process/__fixtures__/command-test-fixtures'
import { readPullRequestDiffWithGit } from './read-pull-request-diff'

describe('readPullRequestDiffWithGit', () => {
  it('returns the diff of the range', async () => {
    const runCommand = fakeCommands([{ stdout: 'diff --git a/x b/x\n', stderr: '', exitCode: 0 }])

    expect(
      await readPullRequestDiffWithGit({ runCommand })({
        worktreePath: '/worktree',
        from: 'aaa111',
        to: 'bbb222',
      }),
    ).toStrictEqual({ diff: 'diff --git a/x b/x\n' })
  })
})
