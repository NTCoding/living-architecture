import { describe, expect, it } from 'vitest'
import { failingCommand, fakeCommands } from '../process/__fixtures__/command-test-fixtures'
import { readGithubIssue } from './issue'

const request = { workingDirectory: '/repo', issueNumber: 455 }

function issueWith(body: string | null) {
  const stdout = JSON.stringify({ title: 'Add a review cycle', body })
  return fakeCommands([{ stdout, stderr: '', exitCode: 0 }])
}

describe('readGithubIssue', () => {
  it('returns the title and the body of the issue', async () => {
    expect(await readGithubIssue(issueWith('The problem.'), request)).toStrictEqual({
      title: 'Add a review cycle',
      body: 'The problem.',
    })
  })

  it('asks gh for the issue', async () => {
    const runCommand = issueWith('The problem.')

    await readGithubIssue(runCommand, request)

    expect(runCommand.requests[0]?.arguments).toStrictEqual([
      'issue',
      'view',
      '455',
      '--json',
      'title,body',
    ])
  })

  it('returns an empty body when the issue has none', async () => {
    expect((await readGithubIssue(issueWith(null), request)).body).toBe('')
  })

  it('throws when gh fails', async () => {
    await expect(readGithubIssue(failingCommand('no such issue'), request)).rejects.toThrow(
      'no such issue',
    )
  })
})
