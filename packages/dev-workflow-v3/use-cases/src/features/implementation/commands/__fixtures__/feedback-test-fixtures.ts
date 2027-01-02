import type { CollectedFeedbackItem } from '../collect-feedback'
import { conversation } from './conversation-test-fixtures'

export function feedbackItem(
  overrides: Partial<CollectedFeedbackItem> = {},
): CollectedFeedbackItem {
  return {
    reviewer: 'code-review',
    source: 'agent',
    file: 'src/order.ts',
    line: 12,
    rule: 'SD-005',
    headline: 'A domain decision sits in the adapter.',
    summary: 'A domain decision sits in the adapter.',
    commentId: 501,
    threadId: 'PRRT_1',
    url: 'https://github.test/pull/600#discussion_r501',
    inThread: true,
    agreed: null,
    ...overrides,
  }
}

export function approvedResponse(overrides: Readonly<Record<string, unknown>> = {}): unknown {
  return {
    commentId: 501,
    raisedBy: 'code-review',
    place: 'src/order.ts:12',
    summary: 'A domain decision sits in the adapter.',
    problem: 'The adapter decides too much.',
    action: 'fix',
    response: 'The rule moves to the value object.',
    scopeChange: null,
    ...overrides,
  }
}

export const agentWork = {
  model: 'anthropic/claude-sonnet-4-6',
  thinking: 'low',
  worktreePath: '/worktrees/issue-455',
}

/** Writes down what is posted on the pull request, in the order it is posted. */
export function recordedPullRequest() {
  const written: string[] = []
  return {
    written,
    readConversation: async () => conversation(),
    commentOnPullRequest: async (request: { readonly body: string }) => {
      written.push(`comment: ${request.body}`)
      return { commentId: 7001 }
    },
    replyToReviewComment: async (request: {
      readonly commentId: number
      readonly body: string
    }) => {
      written.push(`reply to ${String(request.commentId)}: ${request.body}`)
    },
    resolveReviewThread: async (request: { readonly threadId: string }) => {
      written.push(`resolved ${request.threadId}`)
    },
    readBody: async () => '## Description',
    replaceBody: async (request: { readonly body: string }) => {
      written.push(`body: ${request.body}`)
    },
  }
}
