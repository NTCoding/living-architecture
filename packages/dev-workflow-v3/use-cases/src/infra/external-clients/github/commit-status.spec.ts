import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../process/__fixtures__/command-test-fixtures'
import { answered } from './__fixtures__/github-test-fixtures'
import { readGithubCommitStatuses } from './commit-status'

describe('readGithubCommitStatuses', () => {
  it('returns the statuses of the commit', async () => {
    const status = { context: 'CodeRabbit', state: 'success', description: 'Review completed' }
    const runCommand = fakeCommands([answered({ state: 'success', statuses: [status] })])

    expect(
      await readGithubCommitStatuses(runCommand, {
        workingDirectory: '/repo',
        commitSha: 'aaa111',
      }),
    ).toStrictEqual([status])
  })

  it('asks for the status of the commit', async () => {
    const runCommand = fakeCommands([answered({ statuses: [] })])

    await readGithubCommitStatuses(runCommand, { workingDirectory: '/repo', commitSha: 'aaa111' })

    expect(runCommand.requests[0]?.arguments).toStrictEqual([
      'api',
      'repos/{owner}/{repo}/commits/aaa111/status?per_page=100',
    ])
  })
})
