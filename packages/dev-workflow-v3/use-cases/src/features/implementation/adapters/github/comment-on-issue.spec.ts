import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../../../../infra/external-clients/process/__fixtures__/command-test-fixtures'
import { commentOnIssueWithGithub } from './comment-on-issue'

describe('commentOnIssueWithGithub', () => {
  const created = {
    stdout:
      '{"id":991,"created_at":"2026-10-18T10:00:00Z","html_url":"https://github.test/comments/991"}',
    stderr: '',
    exitCode: 0,
  }

  it('returns the comment that was created', async () => {
    const posted = await commentOnIssueWithGithub({
      runCommand: fakeCommands([created]),
      workingDirectory: '/repo',
    })({ issueNumber: 500, body: '## Plan' })

    expect(posted).toStrictEqual({
      commentId: 991,
      createdAt: '2026-10-18T10:00:00Z',
      url: 'https://github.test/comments/991',
    })
  })

  it('posts the comment on the issue', async () => {
    const runCommand = fakeCommands([created])

    await commentOnIssueWithGithub({ runCommand, workingDirectory: '/repo' })({
      issueNumber: 500,
      body: '## Plan',
    })

    expect(runCommand.requests[0]?.arguments).toContain('repos/{owner}/{repo}/issues/500/comments')
  })
})
