import { describe, expect, it } from 'vitest'
import {
  createGithubPullRequest,
  readGithubPullRequestBody,
  replaceGithubPullRequestBody,
} from './pull-request'
import { fakeCommands, failingCommand } from '../process/__fixtures__/command-test-fixtures'

const request = {
  workingDirectory: '/worktree',
  branch: 'issue-455-add-it',
  title: 'feat: add it',
  body: 'The description.',
}

const createdPullRequest = [
  { stdout: 'https://github.com/o/r/pull/549', stderr: '', exitCode: 0 },
  { stdout: '{"number":549,"url":"https://github.com/o/r/pull/549"}', stderr: '', exitCode: 0 },
]

describe('createGithubPullRequest', () => {
  it('returns the number and the url of the pull request', async () => {
    const created = await createGithubPullRequest(fakeCommands(createdPullRequest), request)

    expect(created).toStrictEqual({ number: 549, url: 'https://github.com/o/r/pull/549' })
  })

  it('creates the pull request for the branch', async () => {
    const runCommand = fakeCommands(createdPullRequest)

    await createGithubPullRequest(runCommand, request)

    expect(runCommand.requests[0]?.arguments).toStrictEqual([
      'pr',
      'create',
      '--title',
      'feat: add it',
      '--body',
      'The description.',
      '--head',
      'issue-455-add-it',
    ])
  })

  it('updates the pull request that already exists for the branch', async () => {
    const runCommand = fakeCommands([
      { stdout: '', stderr: 'a pull request for branch already exists', exitCode: 1 },
      { stdout: '', stderr: '', exitCode: 0 },
      { stdout: '{"number":549,"url":"https://github.com/o/r/pull/549"}', stderr: '', exitCode: 0 },
    ])

    const created = await createGithubPullRequest(runCommand, request)

    expect(created.number).toBe(549)
    expect(runCommand.requests[1]?.arguments).toStrictEqual([
      'pr',
      'edit',
      'issue-455-add-it',
      '--title',
      'feat: add it',
      '--body',
      'The description.',
    ])
  })

  it('fails when gh cannot create the pull request at all', async () => {
    await expect(createGithubPullRequest(failingCommand('not logged in'), request)).rejects.toThrow(
      'The pull request was not created: not logged in',
    )
  })
})

describe('readGithubPullRequestBody', () => {
  it('returns the body', async () => {
    const runCommand = fakeCommands([
      { stdout: '{"body":"## Description"}', stderr: '', exitCode: 0 },
    ])

    expect(
      await readGithubPullRequestBody(runCommand, {
        workingDirectory: '/repo',
        pullRequestNumber: 600,
      }),
    ).toBe('## Description')
  })
})

describe('replaceGithubPullRequestBody', () => {
  it('writes the new body', async () => {
    const runCommand = fakeCommands([{ stdout: '', stderr: '', exitCode: 0 }])

    await replaceGithubPullRequestBody(runCommand, {
      workingDirectory: '/repo',
      pullRequestNumber: 600,
      body: '## Description',
    })

    expect(runCommand.requests[0]?.arguments).toStrictEqual([
      'pr',
      'edit',
      '600',
      '--body',
      '## Description',
    ])
  })
})
