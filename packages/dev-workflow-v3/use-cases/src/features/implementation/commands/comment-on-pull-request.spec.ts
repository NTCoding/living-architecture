import { describe, expect, it } from 'vitest'
import { CommentOnPullRequest } from './comment-on-pull-request'

const comment = { pullRequestNumber: 549, body: 'The review has finished.' }

describe('CommentOnPullRequest', () => {
  it('posts the comment on the pull request', async () => {
    const posted: unknown[] = []

    await new CommentOnPullRequest(async (request) => {
      posted.push(request)
      return { commentId: 7001 }
    }).execute(comment)

    expect(posted).toStrictEqual([comment])
  })

  it('returns the comment', async () => {
    const commentOnPullRequest = new CommentOnPullRequest(async () => ({ commentId: 7001 }))

    expect(await commentOnPullRequest.execute(comment)).toStrictEqual({ commentId: 7001 })
  })
})
