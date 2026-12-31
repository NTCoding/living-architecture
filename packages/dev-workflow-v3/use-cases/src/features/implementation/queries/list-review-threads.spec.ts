import { describe, expect, it } from 'vitest'
import {
  answered,
  commentNode,
  connectionPages,
  pullRequestDetails,
  threadNode,
} from '../../../infra/external-clients/github/__fixtures__/github-test-fixtures'
import { fakeCommands } from '../../../infra/external-clients/process/__fixtures__/command-test-fixtures'
import { OpenReviewThreadsLoader } from '../data-access/review-threads/open-review-threads-loader'
import { ListReviewThreads } from './list-review-threads'

async function listed(...threads: readonly unknown[]) {
  const runCommand = fakeCommands([
    answered(pullRequestDetails),
    connectionPages([]),
    connectionPages(threads),
  ])
  return await new ListReviewThreads(new OpenReviewThreadsLoader(runCommand, '/repo')).execute({
    pullRequestNumber: '600',
  })
}

describe('ListReviewThreads', () => {
  it('returns the pull request', async () => {
    const { pullRequestNumber, url } = await listed()

    expect([pullRequestNumber, url]).toStrictEqual([600, 'https://github.test/pull/600'])
  })

  it('returns what a reader needs to find a thread', async () => {
    const thread = threadNode({
      comments: {
        nodes: [
          commentNode(),
          commentNode({
            author: { __typename: 'User', login: 'hubot' },
            body: 'To what?\n\nThe name is short.',
          }),
        ],
        pageInfo: { hasNextPage: false },
      },
    })

    expect((await listed(thread)).files).toStrictEqual([
      {
        file: 'src/order.ts',
        threads: [
          {
            id: 'PRRT_1',
            line: 12,
            authors: ['octocat', 'hubot'],
            latestComment: 'To what?',
          },
        ],
      },
    ])
  })

  it('puts the threads of a file together', async () => {
    const { files } = await listed(
      threadNode(),
      threadNode({ id: 'PRRT_2', path: 'src/total.ts' }),
      threadNode({ id: 'PRRT_3' }),
    )

    expect(files.map(({ threads }) => threads.map((thread) => thread.id))).toStrictEqual([
      ['PRRT_1', 'PRRT_3'],
      ['PRRT_2'],
    ])
  })

  it('leaves out a resolved thread', async () => {
    expect((await listed(threadNode({ isResolved: true }))).count()).toBe(0)
  })

  it('counts the threads of every file', async () => {
    const threads = await listed(threadNode(), threadNode({ id: 'PRRT_2', path: 'src/total.ts' }))

    expect(threads.count()).toBe(2)
  })
})
