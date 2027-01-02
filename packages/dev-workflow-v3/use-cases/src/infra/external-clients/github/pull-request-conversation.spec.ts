import { describe, expect, it } from 'vitest'
import { fakeCommands } from '../process/__fixtures__/command-test-fixtures'
import {
  answered,
  commentNode,
  connectionPages,
  pullRequestDetails,
  threadNode,
  writtenComment,
} from './__fixtures__/github-test-fixtures'
import {
  readGithubPullRequestConversation,
  readGithubPullRequestDetails,
  readGithubReviewThreads,
  resolveGithubReviewThread,
} from './pull-request-conversation'

const request = { workingDirectory: '/repo', pullRequestNumber: 600 }

describe('readGithubPullRequestDetails', () => {
  it('returns the pull request with the issues that it closes', async () => {
    const issue = { number: 455, title: 'Guard the empty list', body: 'An empty list crashes.' }
    const runCommand = fakeCommands([answered(pullRequestDetails), connectionPages([issue])])

    expect(await readGithubPullRequestDetails(runCommand, request)).toStrictEqual({
      number: 600,
      title: 'feat(orders): guard the empty list',
      body: '## Description',
      url: 'https://github.test/pull/600',
      isOpen: true,
      headBranch: 'issue-455-guard',
      headSha: 'sha-1',
      baseBranch: 'main',
      isFromFork: false,
      linkedIssues: [issue],
    })
  })
})

describe('readGithubReviewThreads', () => {
  it('returns the threads of every page', async () => {
    const runCommand = fakeCommands([
      connectionPages([threadNode()], [threadNode({ id: 'PRRT_2' })]),
    ])

    const threads = await readGithubReviewThreads(runCommand, request)

    expect(threads.map((thread) => thread.id)).toStrictEqual(['PRRT_1', 'PRRT_2'])
  })

  it('asks for the end of the threads only, because gh follows the first pageInfo', async () => {
    const runCommand = fakeCommands([connectionPages([threadNode()])])

    await readGithubReviewThreads(runCommand, request)

    expect(runCommand.requests[0]?.arguments.at(-1)?.match(/pageInfo/g)).toHaveLength(1)
  })

  it('returns a comment with an identifier of more than 32 bits', async () => {
    const [thread] = await readGithubReviewThreads(
      fakeCommands([connectionPages([threadNode()])]),
      request,
    )

    expect(thread?.comments).toStrictEqual([writtenComment])
  })

  it('reads the rest of a thread with more than a hundred comments', async () => {
    const long = threadNode({
      comments: { totalCount: 101, nodes: [commentNode()] },
    })
    const everyComment = answered([
      { data: { node: { items: { nodes: [commentNode()] } } } },
      { data: { node: { items: { nodes: [commentNode({ body: 'The last one.' })] } } } },
    ])

    const [thread] = await readGithubReviewThreads(
      fakeCommands([connectionPages([long]), everyComment]),
      request,
    )

    expect(thread?.comments.map((comment) => comment.body)).toStrictEqual([
      'Please rename this.',
      'The last one.',
    ])
  })

  it('returns the comment of a deleted account without an author', async () => {
    const orphan = threadNode({
      comments: { totalCount: 1, nodes: [commentNode({ author: null })] },
    })

    const [thread] = await readGithubReviewThreads(
      fakeCommands([connectionPages([orphan])]),
      request,
    )

    expect(thread?.comments[0]?.author).toBeNull()
  })
})

describe('readGithubPullRequestConversation', () => {
  it('returns the reviews with the commit that they are about', async () => {
    const review = {
      ...commentNode(),
      state: 'CHANGES_REQUESTED',
      commit: { oid: 'sha-1' },
      submittedAt: '2026-01-01T10:00:00Z',
    }
    const runCommand = fakeCommands([
      connectionPages([review]),
      connectionPages([]),
      connectionPages([]),
    ])

    const { reviews } = await readGithubPullRequestConversation(runCommand, request)

    expect(reviews).toStrictEqual([
      { state: 'CHANGES_REQUESTED', commitSha: 'sha-1', comment: writtenComment },
    ])
  })

  it('returns a pending review without a commit or a date', async () => {
    const review = { ...commentNode(), state: 'PENDING', commit: null, submittedAt: null }
    const runCommand = fakeCommands([
      connectionPages([review]),
      connectionPages([]),
      connectionPages([]),
    ])

    const { reviews } = await readGithubPullRequestConversation(runCommand, request)

    expect(reviews).toStrictEqual([
      {
        state: 'PENDING',
        commitSha: null,
        comment: { ...writtenComment, writtenAt: 'not submitted' },
      },
    ])
  })

  it('returns the comments and the threads', async () => {
    const runCommand = fakeCommands([
      connectionPages([]),
      connectionPages([commentNode()]),
      connectionPages([threadNode()]),
    ])

    const conversation = await readGithubPullRequestConversation(runCommand, request)

    expect([conversation.comments, conversation.threads.length]).toStrictEqual([
      [writtenComment],
      1,
    ])
  })
})

describe('resolveGithubReviewThread', () => {
  it('resolves the thread by its identifier', async () => {
    const runCommand = fakeCommands([answered({})])

    await resolveGithubReviewThread(runCommand, { workingDirectory: '/repo', threadId: 'PRRT_1' })

    expect(runCommand.requests[0]?.arguments).toContain('threadId=PRRT_1')
  })
})
