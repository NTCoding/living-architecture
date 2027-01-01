import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../../../../infra/external-clients/process/__fixtures__/command-test-fixtures'
import { commentOnPullRequestWithGithub } from './comment-on-pull-request'

const comment = { pullRequestNumber: 549, body: 'Ready for a person.' }

function createdComment() {
  return fakeCommands([
    {
      stdout:
        '{"id":991,"created_at":"2026-10-18T10:00:00Z","html_url":"https://github.test/comments/991"}',
      stderr: '',
      exitCode: 0,
    },
  ])
}

describe('commentOnPullRequestWithGithub', () => {
  it('posts the comment in the conversation of the pull request', async () => {
    const runCommand = createdComment()

    await commentOnPullRequestWithGithub({ runCommand, workingDirectory: '/repo' })(comment)

    expect(runCommand.requests[0]?.arguments).toContain('repos/{owner}/{repo}/issues/549/comments')
  })

  it('returns the comment', async () => {
    const commentOnPullRequest = commentOnPullRequestWithGithub({
      runCommand: createdComment(),
      workingDirectory: '/repo',
    })

    expect((await commentOnPullRequest(comment)).commentId).toBe(991)
  })
})
