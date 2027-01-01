import { afterEach, describe, expect, it } from 'vitest'
import {
  removeSandboxes,
  SandboxDatabase,
  type RunSeed,
} from '../../../../infra/external-clients/mastra-sqlite/__fixtures__/mastra-sqlite-sandbox'
import { MastraSqliteTelemetryStorageClient } from './mastra-sqlite-telemetry-storage-client'

afterEach(removeSandboxes)

const RUN = {
  runId: 'issue-501-35',
  createdAt: '2026-10-26T19:00:00.000Z',
  updatedAt: '2026-10-26T19:30:00.000Z',
} as const

const OPENED_PULL_REQUEST = {
  'open-pull-request': {
    status: 'success',
    output: { pullRequestNumber: 579, pullRequestUrl: 'https://github.test/pull/579' },
  },
}

const BUILT: RunSeed = { ...RUN, snapshot: { status: 'success', context: OPENED_PULL_REQUEST } }

const ADDRESSED: RunSeed & { readonly runId: string } = {
  workflowName: 'address-pull-request-feedback',
  runId: 'pull-request-579-1',
  createdAt: '2026-10-26T21:00:00.000Z',
  updatedAt: '2026-10-26T21:05:00.000Z',
  snapshot: { status: 'success', context: {} },
}

function storageWith({ runs }: { readonly runs: readonly RunSeed[] }) {
  const sandbox = new SandboxDatabase()
  sandbox.seed(runs, [], [])
  return new MastraSqliteTelemetryStorageClient(
    sandbox.client,
    () => true,
    () => '2026-10-26T23:00:00.000Z',
  )
}

describe('the checks on GitHub in the summary of a run', () => {
  const failedChecks = [{ name: 'main', url: 'https://github.test/checks/main' }]

  const cycleThatLooked = (runId: string, output?: unknown) => ({
    ...RUN,
    workflowName: 'review-cycle',
    runId,
    snapshot: {
      context: {
        'wait-for-github-checks':
          output === undefined ? { status: 'running' } : { status: 'success', output },
      },
    },
  })

  it.each([
    ['passed', { githubChecks: 'passed', failedChecks: [] }, { status: 'passed', failed: [] }],
    ['failed', { githubChecks: null, failedChecks }, { status: 'failed', failed: failedChecks }],
    [
      'left out',
      { githubChecks: 'left-out', failedChecks },
      { status: 'left-out', failed: failedChecks },
    ],
    ['still running', undefined, { status: 'waiting', failed: [] }],
  ])('are %s when the newest review cycle recorded that', async (_state, output, expected) => {
    const storage = storageWith({
      runs: [BUILT, cycleThatLooked('issue-501-35-review-1', output)],
    })

    const [summary] = await storage.listRunSummaries()

    expect(summary?.githubChecks).toStrictEqual(expected)
  })

  it('are missing while no review cycle looked at them', async () => {
    const storage = storageWith({ runs: [BUILT] })

    const [summary] = await storage.listRunSummaries()

    expect(summary).not.toHaveProperty('githubChecks')
  })

  it('belong to the newest run on the pull request', async () => {
    const storage = storageWith({
      runs: [
        BUILT,
        cycleThatLooked('issue-501-35-review-1', { githubChecks: 'passed', failedChecks: [] }),
        ADDRESSED,
        cycleThatLooked(`${ADDRESSED.runId}-review-2`, { githubChecks: null, failedChecks }),
      ],
    })

    const [summary] = await storage.listRunSummaries()

    expect(summary?.githubChecks?.status).toBe('failed')
  })
})

describe('the verdicts in the summary of a run', () => {
  it.each([
    { atTheEnd: ['coderabbit'], status: 'findings' },
    { atTheEnd: [], status: 'passed' },
  ])(
    'has $status for CodeRabbit when $atTheEnd asked for changes at the end of the newest run',
    async ({ atTheEnd, status }) => {
      const endedWith = (step: string, changesRequestedBy: readonly string[]) => ({
        [step]: { status: 'success', output: { changesRequestedBy } },
      })
      const storage = storageWith({
        runs: [
          {
            ...RUN,
            snapshot: {
              status: 'success',
              context: {
                ...OPENED_PULL_REQUEST,
                ...endedWith('mark-ready-for-human', ['coderabbit']),
              },
            },
          },
          {
            ...RUN,
            workflowName: 'review-cycle',
            runId: 'issue-501-35-review-1',
            snapshot: {
              context: {
                'wait-for-coderabbit': {
                  status: 'success',
                  output: { coderabbitStatus: 'reviewed' },
                },
              },
            },
          },
          {
            ...ADDRESSED,
            snapshot: { status: 'success', context: endedWith('report-feedback', atTheEnd) },
          },
        ],
      })

      const [summary] = await storage.listRunSummaries()

      expect(summary?.verdicts.map((verdict) => verdict.status)).toStrictEqual([status])
    },
  )

  it('keeps the verdicts of the last review after a run that addresses feedback', async () => {
    const reviewed = { 'code-review': { status: 'success' } }
    const storage = storageWith({
      runs: [
        BUILT,
        {
          ...RUN,
          workflowName: 'review-cycle',
          runId: 'issue-501-35-review-1',
          snapshot: {
            context: {
              ...reviewed,
              'collect-verdicts': {
                status: 'success',
                output: { reviewerStatuses: { 'code-review': 'APPROVED' } },
              },
            },
          },
        },
        ADDRESSED,
        {
          ...RUN,
          workflowName: 'review-cycle',
          runId: `${ADDRESSED.runId}-review-2`,
          snapshot: { context: { input: { cyclesReview: false }, ...reviewed } },
        },
      ],
    })

    const [summary] = await storage.listRunSummaries()

    expect(summary?.verdicts).toStrictEqual([{ reviewer: 'code-review', status: 'passed' }])
  })
})
