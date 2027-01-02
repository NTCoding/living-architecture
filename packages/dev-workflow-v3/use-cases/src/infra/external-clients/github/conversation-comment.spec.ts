import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../process/__fixtures__/command-test-fixtures'
import { answered } from './__fixtures__/github-test-fixtures'
import { createGithubConversationComment } from './conversation-comment'

const request = { workingDirectory: '/repo', number: 600, body: '@octocat please look.' }

function createdComment() {
  return fakeCommands([
    answered({
      id: 4364662115,
      created_at: '2026-01-01T10:00:00Z',
      html_url: 'https://github.test/comments/4364662115',
    }),
  ])
}

describe('createGithubConversationComment', () => {
  it('returns the comment that GitHub created', async () => {
    expect(await createGithubConversationComment(createdComment(), request)).toStrictEqual({
      commentId: 4364662115,
      createdAt: '2026-01-01T10:00:00Z',
      url: 'https://github.test/comments/4364662115',
    })
  })

  it('posts the comment in the conversation of that number', async () => {
    const runCommand = createdComment()

    await createGithubConversationComment(runCommand, request)

    expect(runCommand.requests[0]?.arguments).toContain('repos/{owner}/{repo}/issues/600/comments')
  })

  it('sends the body as text', async () => {
    const runCommand = createdComment()

    await createGithubConversationComment(runCommand, request)

    expect(runCommand.requests[0]?.arguments.slice(-2)).toStrictEqual([
      '--raw-field',
      'body=@octocat please look.',
    ])
  })
})
