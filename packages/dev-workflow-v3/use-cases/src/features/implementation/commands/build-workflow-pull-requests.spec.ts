import { describe, expect, it } from 'vitest'
import {
  helpfulModel,
  openedPullRequest,
  startedOnPullRequest,
} from './__fixtures__/build-workflow-test-fixtures'
import {
  failed,
  finding,
  recordedWorld,
  succeeded,
  suspended,
} from './__fixtures__/build-workflow-expectation-fixtures'
import type { World } from './__fixtures__/build-workflow-test-fixtures'
import { committedWork, generated } from './__fixtures__/agent-test-fixtures'
import {
  conversation,
  reviewThread,
  submittedReview,
  writtenComment,
} from './__fixtures__/conversation-test-fixtures'

describe('the review of a pull request without a run', () => {
  it('posts who reviews before the verdicts', async () => {
    const { written, world } = recordedWorld()
    await startedOnPullRequest('review-pull-request', world)

    expect(written).toStrictEqual([
      expect.stringContaining('Agents started:\n- architecture-review'),
      expect.stringContaining('- task-check: APPROVED'),
    ])
  })

  it('leaves out task-check when no issue is linked', async () => {
    const { started } = await startedOnPullRequest('review-pull-request', {
      openPullRequestForReview: async () => ({ ...openedPullRequest, linkedIssues: [] }),
    })

    expect(started).toStrictEqual(
      succeeded({ reviewers: ['architecture-review', 'code-review', 'bug-scanner'] }),
    )
  })

  it('changes nothing in the branch', async () => {
    const { written, world } = recordedWorld()
    await startedOnPullRequest('review-pull-request', {
      ...world,
      generate: async (request) =>
        generated({
          status: 'OPEN_FEEDBACK',
          findings: [{ ...finding, summary: request.agentId }],
        }),
    })

    expect(written).not.toContain('pushed')
  })

  it('starts at the branch that the pull request merges into', async () => {
    const asked: unknown[] = []
    await startedOnPullRequest('review-pull-request', {
      findMergeBase: async ({ baseBranch }) => {
        asked.push(baseBranch)
        return 'the-merge-base'
      },
    })

    expect(asked).toStrictEqual(['main'])
  })

  it('fails before it comments when the base branch already has every commit', async () => {
    const { written, world } = recordedWorld()
    const { started } = await startedOnPullRequest('review-pull-request', {
      ...world,
      findMergeBase: async ({ commitSha }) => commitSha,
    })

    expect([started, written]).toStrictEqual([failed('There is nothing to review.'), []])
  })

  it('tells the reviewers that the pull request comes from a fork', async () => {
    const access = new Set<string>()
    await startedOnPullRequest('review-pull-request', {
      openPullRequestForReview: async () => ({ ...openedPullRequest, isFromFork: true }),
      generate: async (request) => {
        access.add(request.workspaceAccess)
        return await helpfulModel(request)
      },
    })

    expect(access).toStrictEqual(new Set(['read-without-shell']))
  })

  it('shows the reviewers what was decided in the threads', async () => {
    const prompts: string[] = []
    await startedOnPullRequest('review-pull-request', {
      readConversation: async () =>
        conversation({
          threads: [
            reviewThread({
              isResolved: true,
              comments: [
                writtenComment(),
                writtenComment({
                  id: 4307,
                  body: '[dev-workflow-v3] [cycle 1] ❌ **Rejected**: The client is shared.',
                }),
              ],
            }),
          ],
        }),
      generate: async (request) => {
        prompts.push(request.prompt)
        return await helpfulModel(request)
      },
    })

    expect(prompts[0]).toContain('The client is shared.')
  })

  it('records why it failed', async () => {
    const recorded: unknown[] = []
    await startedOnPullRequest('review-pull-request', {
      generate: async () => generated('prose'),
      recordRunOutcome: async ({ workflowId, status }) => {
        recorded.push({ workflowId, status })
      },
    })

    expect(recorded).toContainEqual({ workflowId: 'review-pull-request', status: 'failed' })
  })
})

describe('the feedback on a pull request without a run', () => {
  const withOneNewCommit: World['checkWorkCommitted'] = async ({ from }) => ({
    ...committedWork,
    hasCommit: from !== 'bbb222',
    sha: 'bbb222',
  })

  it('is addressed before the thread is resolved', async () => {
    const { written, world } = recordedWorld()
    await startedOnPullRequest('address-pull-request-feedback', {
      ...world,
      checkWorkCommitted: withOneNewCommit,
      readConversation: async () => conversation({ threads: [reviewThread()] }),
    })

    expect(written).toStrictEqual([
      'pushed',
      'reply to 4306: [dev-workflow-v3] [cycle 1] The port is used now.',
      'resolved PRRT_1',
    ])
  })

  it('waits for the approval of the responses', async () => {
    const { started } = await startedOnPullRequest(
      'address-pull-request-feedback',
      { readConversation: async () => conversation({ threads: [reviewThread()] }) },
      { fixApproval: true },
    )

    expect(started).toStrictEqual(suspended('wait-for-responses-approval', { kind: 'responses' }))
  })

  it('is not planned again when a person already agreed to the response', async () => {
    const { written, world } = recordedWorld()
    await startedOnPullRequest(
      'address-pull-request-feedback',
      {
        ...world,
        checkWorkCommitted: withOneNewCommit,
        readConversation: async () =>
          conversation({
            threads: [
              reviewThread({
                comments: [
                  writtenComment(),
                  writtenComment({
                    id: 4307,
                    body: '[main-agent] Confirmed with user: The port is missing.',
                  }),
                ],
              }),
            ],
          }),
      },
      { fixApproval: true },
    )

    expect(written).toStrictEqual([
      'pushed',
      'reply to 4306: [dev-workflow-v3] [cycle 1] Done as planned: The port is used now.',
      'resolved PRRT_1',
    ])
  })

  it('reports what is still open at the end', async () => {
    const { started } = await startedOnPullRequest('address-pull-request-feedback', {
      readConversation: async () =>
        conversation({ threads: [reviewThread()], reviews: [submittedReview()] }),
    })

    expect(started).toStrictEqual(
      succeeded({
        openThreads: [
          'src/order.ts:3 [octocat] Use the port. https://github.test/pull/549#discussion_r4306',
        ],
        changesRequestedBy: ['octocat'],
      }),
    )
  })
})
