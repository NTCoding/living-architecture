import { describe, expect, it } from 'vitest'
import { PublishFailedChecks } from './publish-failed-checks'
import { conversation, writtenComment } from './__fixtures__/conversation-test-fixtures'

const request = {
  pullRequestNumber: 549,
  commitSha: 'aaa111',
  cycleNumber: 2,
  failed: [
    { name: 'main', url: 'https://github.test/checks/main' },
    { name: 'knip', url: 'https://github.test/checks/knip' },
  ],
}

const COMMENT = [
  '[dev-workflow-v3] [cycle 2] These checks failed on GitHub for the commit aaa111:',
  '',
  '- [main](https://github.test/checks/main)',
  '- [knip](https://github.test/checks/knip)',
].join('\n')

function pullRequestWith(comments: readonly unknown[] = []) {
  const posted: unknown[] = []
  const command = new PublishFailedChecks({
    readLog: async ({ commitSha, check }) => `${check.name} is red at ${commitSha}`,
    commentOnPullRequest: async (comment) => {
      posted.push(comment)
      return { commentId: 7001 }
    },
    readConversation: async () => conversation({ comments }),
  })
  return { posted, command }
}

describe('PublishFailedChecks', () => {
  it('comments the names of the failed checks with their pages', async () => {
    const { command, posted } = pullRequestWith()

    await command.execute(request)

    expect(posted).toStrictEqual([{ pullRequestNumber: 549, body: COMMENT }])
  })

  it('returns the comment with the log of every check', async () => {
    expect(await pullRequestWith().command.execute(request)).toStrictEqual({
      commentId: 7001,
      headline: 'Failed checks on GitHub: main, knip',
      summary: [
        'The check main failed: https://github.test/checks/main',
        'The end of its log:',
        '<log>',
        'main is red at aaa111',
        '</log>',
        '',
        'The check knip failed: https://github.test/checks/knip',
        'The end of its log:',
        '<log>',
        'knip is red at aaa111',
        '</log>',
      ].join('\n'),
    })
  })

  it('returns the comment of an earlier try', async () => {
    const earlier = writtenComment({ id: 6001, body: COMMENT })

    expect(await pullRequestWith([earlier]).command.execute(request)).toMatchObject({
      commentId: 6001,
    })
  })

  it('does not comment again after an earlier try', async () => {
    const { command, posted } = pullRequestWith([writtenComment({ id: 6001, body: COMMENT })])

    await command.execute(request)

    expect(posted).toStrictEqual([])
  })
})
