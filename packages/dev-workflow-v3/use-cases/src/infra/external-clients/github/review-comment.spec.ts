import { describe, expect, it } from 'vitest'
import { createGithubReviewComment, replyToGithubReviewComment } from './review-comment'
import { fakeCommands } from '../process/__fixtures__/command-test-fixtures'

describe('createGithubReviewComment', () => {
  it('returns the id of the comment that GitHub created', async () => {
    const runCommand = fakeCommands([
      { stdout: '{"headRefOid":"ba7946652b65"}', stderr: '', exitCode: 0 },
      { stdout: '{"id":991}', stderr: '', exitCode: 0 },
    ])

    const commentId = await createGithubReviewComment(runCommand, {
      workingDirectory: '/worktree',
      pullRequestNumber: 549,
      comment: { path: 'src/order.ts', line: 12, body: '**SD-005** A rule.' },
    })

    expect(commentId).toBe(991)
  })

  it('sends the line as a number and everything else as text', async () => {
    const runCommand = fakeCommands([
      { stdout: '{"headRefOid":"ba7946652b65"}', stderr: '', exitCode: 0 },
      { stdout: '{"id":991}', stderr: '', exitCode: 0 },
    ])

    await createGithubReviewComment(runCommand, {
      workingDirectory: '/worktree',
      pullRequestNumber: 549,
      comment: { path: '@types/order.d.ts', line: 12, body: '@octocat please look.' },
    })

    expect(runCommand.requests[1]?.arguments.slice(-10)).toStrictEqual([
      '--field',
      'line=12',
      '--raw-field',
      'commit_id=ba7946652b65',
      '--raw-field',
      'path=@types/order.d.ts',
      '--raw-field',
      'side=RIGHT',
      '--raw-field',
      'body=@octocat please look.',
    ])
  })

  it('returns null when GitHub refuses the line', async () => {
    const runCommand = fakeCommands([
      { stdout: '{"headRefOid":"ba7946652b65"}', stderr: '', exitCode: 0 },
      { stdout: '', stderr: 'gh: Validation Failed (HTTP 422)', exitCode: 1 },
    ])

    expect(
      await createGithubReviewComment(runCommand, {
        workingDirectory: '/worktree',
        pullRequestNumber: 549,
        comment: { path: 'src/order.ts', line: 900, body: 'A rule.' },
      }),
    ).toBeNull()
  })

  it('fails when the comment cannot be posted', async () => {
    const runCommand = fakeCommands([
      { stdout: '{"headRefOid":"ba7946652b65"}', stderr: '', exitCode: 0 },
      { stdout: '', stderr: 'not logged in', exitCode: 1 },
    ])

    await expect(
      createGithubReviewComment(runCommand, {
        workingDirectory: '/worktree',
        pullRequestNumber: 549,
        comment: { path: 'src/order.ts', line: 12, body: 'A rule.' },
      }),
    ).rejects.toThrow('not logged in')
  })
})

describe('replyToGithubReviewComment', () => {
  it('posts the reply on the comment thread', async () => {
    const runCommand = fakeCommands([{ stdout: '', stderr: '', exitCode: 0 }])

    await replyToGithubReviewComment(runCommand, {
      workingDirectory: '/repo',
      pullRequestNumber: 551,
      commentId: 4306,
      body: '[dev-workflow-v3] Addressed.',
    })

    expect(runCommand.requests[0]?.arguments).toContain(
      'repos/{owner}/{repo}/pulls/551/comments/4306/replies',
    )
  })

  it('sends the reply as text', async () => {
    const runCommand = fakeCommands([{ stdout: '', stderr: '', exitCode: 0 }])

    await replyToGithubReviewComment(runCommand, {
      workingDirectory: '/repo',
      pullRequestNumber: 551,
      commentId: 4306,
      body: '@octocat please look.',
    })

    expect(runCommand.requests[0]?.arguments.slice(-2)).toStrictEqual([
      '--raw-field',
      'body=@octocat please look.',
    ])
  })
})
