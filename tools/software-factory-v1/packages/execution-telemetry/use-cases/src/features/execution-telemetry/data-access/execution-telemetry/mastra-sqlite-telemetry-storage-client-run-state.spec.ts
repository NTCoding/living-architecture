import { afterEach, describe, expect, it } from 'vitest'
import {
  removeSandboxes,
  SandboxDatabase,
  stepSpan,
  type RunSeed,
  type SpanSeed,
} from '../../../../infra/external-clients/mastra-sqlite/__fixtures__/mastra-sqlite-sandbox'
import { MastraSqliteTelemetryStorageClient } from './mastra-sqlite-telemetry-storage-client'

afterEach(removeSandboxes)

const RUN = {
  runId: 'issue-501-35',
  createdAt: '2026-10-26T19:00:00.000Z',
  updatedAt: '2026-10-26T19:30:00.000Z',
} as const

const CONVERSATION = {
  kind: 'problem',
  title: 'Two functions have the same name',
  raisedBy: 'implementer',
  context: 'Both are called `parse`.',
  request: 'Can I rename the second one?',
  needs: 'A yes or another name.',
  messages: [],
  resolved: false,
} as const

const NOW_ISO = '2026-10-26T23:00:00.000Z'

function storageWith(recording: {
  readonly runs: readonly RunSeed[]
  readonly spans?: readonly SpanSeed[]
  readonly isWorkedOn?: (number: number) => boolean
}): MastraSqliteTelemetryStorageClient {
  const sandbox = new SandboxDatabase()
  sandbox.seed(recording.runs, recording.spans ?? [], [])
  return new MastraSqliteTelemetryStorageClient(
    sandbox.client,
    recording.isWorkedOn ?? (() => true),
    () => NOW_ISO,
  )
}

describe('MastraSqliteTelemetryStorageClient', () => {
  describe('listRunSummaries when a run needs a person', () => {
    const PLAN_WAIT = { kind: 'plan', replies: ['approve', 'answer'], version: '07b24d77' }

    it('contains the replies that a suspended run waits for', async () => {
      const storage = storageWith({
        runs: [
          {
            ...RUN,
            snapshot: {
              status: 'suspended',
              context: {
                'wait-for-plan-approval': {
                  status: 'suspended',
                  suspendPayload: { ...PLAN_WAIT, plan: '# Plan', conversations: [CONVERSATION] },
                },
              },
            },
          },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.waitsFor).toStrictEqual({ ...PLAN_WAIT, number: 501, runId: RUN.runId })
    })

    it.each([
      { suspendPayload: { reason: 'Asked.' } },
      { suspendPayload: { ...PLAN_WAIT, text: '# Plan' } },
      { suspendPayload: { ...PLAN_WAIT, conversations: [] } },
    ])('contains no wait when an older factory suspended the run with %j', async (step) => {
      const storage = storageWith({
        runs: [
          {
            ...RUN,
            snapshot: {
              status: 'suspended',
              context: { implement: { status: 'suspended', ...step } },
            },
          },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary).toMatchObject({ status: 'suspended' })
      expect(summary).not.toHaveProperty('waitsFor')
    })

    it('contains the reason of the review that failed inside the run', async () => {
      const storage = storageWith({
        runs: [
          {
            ...RUN,
            snapshot: { status: 'failed', error: { message: 'The review cycle 1 failed.' } },
          },
          {
            ...RUN,
            workflowName: 'review-cycle',
            runId: 'issue-501-35-review-1',
            snapshot: { status: 'failed', error: { message: 'The push was rejected.' } },
          },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.failureReason).toBe('The push was rejected.')
    })

    it('contains the settings that the run was started with', async () => {
      const settings = { model: 'a/b', observerModel: 'c/d', thinking: 'medium' }
      const storage = storageWith({
        runs: [
          {
            ...RUN,
            snapshot: { status: 'running', context: { input: { ...settings, issueNumber: 501 } } },
          },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.settings).toStrictEqual(settings)
    })

    it.each([
      { started: true, reply: undefined, planApproval: 'needed' },
      { started: true, reply: { kind: 'answer', answer: 'Why?' }, planApproval: 'needed' },
      { started: true, reply: { kind: 'approve' }, planApproval: 'given' },
      { started: false, reply: undefined, planApproval: undefined },
    ])(
      'has the plan approval $planApproval when the run started with $started and the reply is $reply',
      async ({ started, reply, planApproval }) => {
        const waiting = {
          status: 'running',
          suspendPayload: {},
          resumePayload: reply,
          resumedAt: Date.parse('2026-10-26T19:40:00.000Z'),
        }
        const context = {
          input: { issueNumber: 501, planApproval: started },
          ...(reply === undefined ? {} : { 'wait-for-plan-approval': waiting }),
        }
        const storage = storageWith({
          runs: [{ ...RUN, snapshot: { status: 'running', context } }],
        })

        const [summary] = await storage.listRunSummaries()

        expect(summary?.planApproval).toBe(planApproval)
      },
    )
  })

  describe('listRunSummaries when a run opened a pull request', () => {
    const OPENED_PULL_REQUEST = {
      'open-pull-request': {
        status: 'success',
        output: { pullRequestNumber: 579, pullRequestUrl: 'https://github.com/o/r/pull/579' },
      },
    }

    const BUILT: RunSeed = {
      ...RUN,
      snapshot: { status: 'success', context: OPENED_PULL_REQUEST },
    }

    function laterRun(workflowName: string, attempt: number, status: string): RunSeed {
      return {
        workflowName,
        runId: `pull-request-579-${String(attempt)}`,
        createdAt: `2026-10-26T2${String(attempt)}:00:00.000Z`,
        updatedAt: `2026-10-26T2${String(attempt)}:05:00.000Z`,
        snapshot: {
          status,
          context: {
            'code-review': { status: 'success' },
            'collect-verdicts': {
              status: 'success',
              output: { reviewerStatuses: { 'code-review': 'OPEN_FEEDBACK' } },
            },
            'wait-for-responses-approval': {
              status: 'suspended',
              suspendPayload: {
                kind: 'responses',
                replies: ['approve'],
                conversations: [CONVERSATION],
              },
            },
          },
        },
      }
    }

    it('links the pull request that the run opened', async () => {
      const [summary] = await storageWith({ runs: [BUILT] }).listRunSummaries()

      expect(summary).toMatchObject({ prNumber: 579, prUrl: 'https://github.com/o/r/pull/579' })
    })

    it('has the status and the wait of the newest later run on the pull request', async () => {
      const storage = storageWith({
        runs: [
          BUILT,
          laterRun('address-pull-request-feedback', 2, 'suspended'),
          laterRun('review-pull-request', 1, 'success'),
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary).toMatchObject({
        runId: 'issue-501-35',
        status: 'suspended',
        boardColumn: 'ai-review',
        waitsFor: {
          kind: 'responses',
          replies: ['approve'],
          number: 579,
          runId: 'pull-request-579-2',
        },
        updatedAt: '2026-10-26T22:05:00.000Z',
      })
    })

    it('keeps the wait of the run that built the ticket after a later review', async () => {
      const waiting: RunSeed = {
        ...BUILT,
        snapshot: {
          status: 'suspended',
          context: {
            ...OPENED_PULL_REQUEST,
            'address-feedback': {
              status: 'suspended',
              suspendPayload: {
                kind: 'question',
                replies: ['answer'],
                conversations: [CONVERSATION],
              },
            },
          },
        },
      }
      const storage = storageWith({
        runs: [waiting, laterRun('review-pull-request', 1, 'success')],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary).toMatchObject({
        status: 'suspended',
        waitsFor: { kind: 'question', number: 501, runId: 'issue-501-35' },
      })
    })

    it('counts only the times in which a later run worked', async () => {
      const later = laterRun('address-pull-request-feedback', 2, 'running')
      const storage = storageWith({
        runs: [BUILT, later],
        spans: [
          stepSpan(
            later.runId,
            's1',
            'plan-responses',
            '2026-10-26T22:00:00.000Z',
            '2026-10-26T22:01:00.000Z',
          ),
          stepSpan(later.runId, 's2', 'address-feedback', '2026-10-26T22:58:00.000Z', null),
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.steps).toMatchObject([{ step: 'fix', durationSeconds: 180 }])
    })

    it('can continue a later run on the pull request when its process is gone', async () => {
      const storage = storageWith({
        runs: [BUILT, laterRun('review-pull-request', 1, 'running')],
        isWorkedOn: (number) => number !== 579,
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary).toMatchObject({
        status: 'suspended',
        waitsFor: { kind: 'stopped', number: 579, runId: 'pull-request-579-1' },
      })
    })

    it('ignores a pull request run without a number when the ticket has no pull request', async () => {
      const storage = storageWith({
        runs: [
          { ...RUN, snapshot: { status: 'failed' } },
          { ...laterRun('review-pull-request', 1, 'success'), runId: 'started-by-hand' },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.status).toBe('failed')
    })

    it('ignores a run on another pull request', async () => {
      const storage = storageWith({
        runs: [
          BUILT,
          { ...laterRun('review-pull-request', 1, 'failed'), runId: 'pull-request-600-1' },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.status).toBe('completed')
    })

    it.each([
      { review: 'issue-501-35-review-1', updatedAt: '2026-10-26T19:55:00.000Z' },
      { review: 'issue-501-3-review-1', updatedAt: RUN.updatedAt },
    ])('was updated at $updatedAt when $review was updated later', async (expected) => {
      const storage = storageWith({
        runs: [
          BUILT,
          {
            ...RUN,
            workflowName: 'review-cycle',
            runId: expected.review,
            updatedAt: '2026-10-26T19:55:00.000Z',
          },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.updatedAt).toBe(expected.updatedAt)
    })

    it('contains the verdicts of the newest review', async () => {
      const storage = storageWith({
        runs: [
          BUILT,
          {
            ...RUN,
            workflowName: 'review-cycle',
            runId: 'issue-501-35-review-1',
            snapshot: {
              context: {
                'code-review': { status: 'success' },
                'wait-for-coderabbit': {
                  status: 'success',
                  output: { coderabbitStatus: 'reviewed' },
                },
              },
            },
          },
          laterRun('review-pull-request', 1, 'success'),
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.verdicts).toStrictEqual([{ reviewer: 'code-review', status: 'findings' }])
    })

    it('contains the reason of a reviewer that did not finish', async () => {
      const reason = 'The model is overloaded.'
      const storage = storageWith({
        runs: [
          BUILT,
          {
            ...RUN,
            workflowName: 'review-cycle',
            runId: 'issue-501-35-review-1',
            snapshot: {
              context: {
                'task-check': {
                  status: 'success',
                  output: {
                    unfinished: { reviewer: 'task-check', reason, changedWorktree: false },
                  },
                },
                'collect-verdicts': {
                  status: 'success',
                  output: { reviewerStatuses: { 'task-check': 'UNFINISHED' } },
                },
              },
            },
          },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.verdicts).toStrictEqual([
        { reviewer: 'task-check', status: 'pending', detail: `did not finish: ${reason}` },
      ])
    })

    it('contains the verdicts of the review inside the run without a later review', async () => {
      const storage = storageWith({
        runs: [
          BUILT,
          {
            ...RUN,
            workflowName: 'review-cycle',
            runId: 'issue-501-35-review-1',
            snapshot: { context: { 'bug-scanner': { status: 'running' } } },
          },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.verdicts).toStrictEqual([{ reviewer: 'bugs', status: 'waiting' }])
    })
  })
})
