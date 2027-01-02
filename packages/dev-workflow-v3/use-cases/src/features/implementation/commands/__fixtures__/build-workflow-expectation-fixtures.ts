import { expect } from 'vitest'
import type { World } from './build-workflow-test-fixtures'

export const finding = {
  file: 'src/order.ts',
  line: 12,
  rule: 'SD-005',
  summary: 'A domain decision sits in the adapter.',
}

export const knownFinding = {
  ...finding,
  reviewer: 'code-review',
  source: 'agent',
  headline: finding.summary,
  commentId: 501,
  threadId: null,
  url: '',
  inThread: true,
}

const REVIEWERS = ['architecture-review', 'code-review', 'bug-scanner', 'task-check']

export function isReviewer(agentId: string): boolean {
  return REVIEWERS.includes(agentId)
}

function objectWith(part: Readonly<Record<string, unknown>>): unknown {
  return expect.objectContaining(part)
}

function textWith(part: string): unknown {
  return expect.stringContaining(part)
}

export function suspended(step: string, payload: Readonly<Record<string, unknown>>): unknown {
  return objectWith({
    status: 'suspended',
    steps: objectWith({ [step]: objectWith({ suspendPayload: objectWith(payload) }) }),
  })
}

export function succeeded(result: Readonly<Record<string, unknown>>): unknown {
  return objectWith({ status: 'success', result: objectWith(result) })
}

export function failed(message: string): unknown {
  return objectWith({ status: 'failed', error: objectWith({ message: textWith(message) }) })
}

/** A world that writes down what the run posts, in the order it posts it. */
export function recordedWorld() {
  const written: string[] = []
  const world = {
    commentOnIssue: async (request) => {
      written.push(`issue: ${request.body}`)
      return {
        commentId: 7000,
        createdAt: '2026-10-18T10:00:00Z',
        url: 'https://github.test/issues/455#issuecomment-7000',
      }
    },
    commentOnPullRequest: async (request) => {
      written.push(`pull request: ${request.body}`)
      return { commentId: 7001 }
    },
    replyToReviewComment: async (request) => {
      written.push(`reply to ${String(request.commentId)}: ${request.body}`)
    },
    resolveReviewThread: async ({ threadId }) => {
      written.push(`resolved ${threadId}`)
    },
    replacePullRequestBody: async ({ body }) => {
      written.push(`body: ${body}`)
    },
    pushBranch: async () => {
      written.push('pushed')
    },
  } satisfies Partial<World>
  return { written, world }
}
