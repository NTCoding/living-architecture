import { afterEach, describe, expect, it } from 'vitest'
import { MastraRowParseError } from '../../../../infra/external-clients/mastra-sqlite/mastra-sqlite-error'
import {
  SandboxDatabase,
  removeSandboxes,
  stepSpan,
  workflowRunSpan,
} from './__fixtures__/mastra-sqlite-sandbox'

afterEach(removeSandboxes)

const RUN_501_35_AT_NINETEEN = {
  runId: 'issue-501-35',
  createdAt: '2026-10-26T19:00:00.000Z',
  updatedAt: '2026-10-26T19:05:00.000Z',
} as const

describe('MastraSqliteTelemetryLoader.loadRunSummaries', () => {
  it('returns one summary per issue using the newest run', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [
        {
          runId: 'issue-501-34',
          createdAt: '2026-10-26T19:02:13.000Z',
          updatedAt: '2026-10-26T19:15:27.000Z',
        },
        {
          runId: 'issue-501-35',
          createdAt: '2026-10-26T19:23:29.000Z',
          updatedAt: '2026-10-26T19:48:48.000Z',
        },
        {
          runId: 'issue-502-1',
          createdAt: '2026-10-26T18:00:00.000Z',
          updatedAt: '2026-10-26T18:30:00.000Z',
        },
      ],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:23:29.000Z', '2026-10-26T19:48:48.000Z'),
        workflowRunSpan('issue-502-1', '2026-10-26T18:00:00.000Z', '2026-10-26T18:30:00.000Z'),
      ],
      [],
    )

    const summaries = (await sandbox.loader.loadRunSummaries()).runs

    expect(summaries.map((summary) => summary.runId)).toStrictEqual(['issue-501-35', 'issue-502-1'])
    expect(summaries.map((summary) => summary.issueNumber)).toStrictEqual([501, 502])
    expect(summaries.map((summary) => summary.updatedAt)).toStrictEqual([
      '2026-10-26T19:48:48.000Z',
      '2026-10-26T18:30:00.000Z',
    ])
    expect(summaries.map((summary) => summary.status)).toStrictEqual(['queued', 'queued'])
  })

  it('omits runs that do not name an issue', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [
        {
          runId: 'e34579ec-agentic-loop',
          createdAt: '2026-10-26T18:21:59.000Z',
          updatedAt: '2026-10-26T18:21:59.000Z',
        },
      ],
      [],
      [],
    )

    const summaries = (await sandbox.loader.loadRunSummaries()).runs

    expect(summaries).toStrictEqual([])
  })

  it('omits runs belonging to non-issue workflows', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [
        {
          runId: 'issue-503-2',
          workflowName: 'review-cycle',
          createdAt: '2026-10-26T18:22:00.000Z',
          updatedAt: '2026-10-26T18:22:00.000Z',
        },
      ],
      [],
      [],
    )

    const summaries = (await sandbox.loader.loadRunSummaries()).runs

    expect(summaries).toStrictEqual([])
  })

  it('aggregates workflow steps into the six pipeline steps with summed durations', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [
        {
          runId: 'issue-501-35',
          createdAt: '2026-10-26T19:23:29.000Z',
          updatedAt: '2026-10-26T19:48:48.000Z',
        },
      ],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', '2026-10-26T20:00:00.000Z'),
        stepSpan(
          'issue-501-35',
          's1',
          'load-issue',
          '2026-10-26T19:00:00.000Z',
          '2026-10-26T19:00:30.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's2',
          'prepare-branch',
          '2026-10-26T19:00:30.000Z',
          '2026-10-26T19:01:00.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's3',
          'draft-plan',
          '2026-10-26T19:01:00.000Z',
          '2026-10-26T19:03:00.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's4',
          'implement',
          '2026-10-26T19:03:00.000Z',
          '2026-10-26T19:13:00.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's5',
          'open-pull-request',
          '2026-10-26T19:13:00.000Z',
          '2026-10-26T19:14:00.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's6',
          'code-review',
          '2026-10-26T19:14:00.000Z',
          '2026-10-26T19:20:00.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's7',
          'mark-ready-for-human',
          '2026-10-26T19:20:00.000Z',
          '2026-10-26T19:20:30.000Z',
        ),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.steps).toStrictEqual([
      { step: 'setup', label: 'Setup', durationSeconds: 60, isAnomaly: false, status: 'completed' },
      { step: 'plan', label: 'Plan', durationSeconds: 120, isAnomaly: false, status: 'completed' },
      {
        step: 'implement',
        label: 'Implement',
        durationSeconds: 600,
        isAnomaly: false,
        status: 'completed',
      },
      {
        step: 'create-pr',
        label: 'PR',
        durationSeconds: 60,
        isAnomaly: false,
        status: 'completed',
      },
      {
        step: 'ai-review',
        label: 'AI Review',
        durationSeconds: 360,
        isAnomaly: false,
        status: 'completed',
      },
      {
        step: 'human-review',
        label: 'Human',
        durationSeconds: 30,
        isAnomaly: false,
        status: 'completed',
      },
    ])
    expect(summary?.totalDurationSeconds).toBe(1230)
    expect(summary?.boardColumn).toBe('human-review')
    expect(summary?.hasAnomaly).toBe(false)
  })

  it('ignores workflow steps that are not part of the pipeline mapping', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', '2026-10-26T19:05:00.000Z'),
        stepSpan(
          'issue-501-35',
          's1',
          'load-issue',
          '2026-10-26T19:00:00.000Z',
          '2026-10-26T19:01:00.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's2',
          'another-step',
          '2026-10-26T19:01:00.000Z',
          '2026-10-26T19:02:00.000Z',
        ),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.steps.map((step) => step.step)).toStrictEqual(['setup'])
    expect(summary?.steps.map((step) => step.durationSeconds)).toStrictEqual([60])
  })

  it('marks a run completed when its workflow run span has ended', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', '2026-10-26T19:05:00.000Z'),
        stepSpan(
          'issue-501-35',
          's1',
          'implement',
          '2026-10-26T19:00:00.000Z',
          '2026-10-26T19:03:00.000Z',
        ),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.status).toBe('completed')
  })

  it('marks a run running when its workflow run span has not ended', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', null),
        stepSpan('issue-501-35', 's1', 'implement', '2026-10-26T19:00:00.000Z', null),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.status).toBe('running')
    expect(summary?.steps.map((step) => step.status)).toStrictEqual(['running'])
  })

  it('uses the snapshot update time as the end of a step that has not finished', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', null),
        stepSpan('issue-501-35', 's1', 'implement', '2026-10-26T19:02:00.000Z', null),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.steps.map((step) => step.durationSeconds)).toStrictEqual([180])
  })

  it('marks a run queued when it has no step spans', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed([RUN_501_35_AT_NINETEEN], [], [])

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.status).toBe('queued')
    expect(summary?.boardColumn).toBe('queued')
    expect(summary?.steps).toStrictEqual([])
    expect(summary?.totalDurationSeconds).toBe(0)
  })

  it('marks a run failed when a step span records an error preview', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', '2026-10-26T19:05:00.000Z'),
        stepSpan(
          'issue-501-35',
          's1',
          'implement',
          '2026-10-26T19:00:00.000Z',
          '2026-10-26T19:03:00.000Z',
          'spawn failed',
        ),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.status).toBe('failed')
  })

  it('places a run in ai review once a review step exists', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', null),
        stepSpan('issue-501-35', 's1', 'review-cycle', '2026-10-26T19:01:00.000Z', null),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.boardColumn).toBe('ai-review')
  })

  it('places a run in implementing while only the implementation steps exist', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', null),
        stepSpan('issue-501-35', 's1', 'implement', '2026-10-26T19:00:00.000Z', null),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.boardColumn).toBe('implementing')
  })

  it('reports a verdict for each reviewer whose workflow step exists', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', null),
        stepSpan(
          'issue-501-35',
          's1',
          'architecture-review',
          '2026-10-26T19:01:00.000Z',
          '2026-10-26T19:02:00.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's2',
          'code-review',
          '2026-10-26T19:02:00.000Z',
          '2026-10-26T19:03:00.000Z',
        ),
        stepSpan(
          'issue-501-35',
          's3',
          'code-review',
          '2026-10-26T19:03:00.000Z',
          '2026-10-26T19:04:00.000Z',
        ),
        stepSpan('issue-501-35', 's4', 'wait-for-coderabbit', '2026-10-26T19:04:00.000Z', null),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.verdicts).toStrictEqual([
      {
        reviewer: 'arch',
        status: 'passed',
        detail: 'review step completed, findings not recorded',
      },
      {
        reviewer: 'code-review',
        status: 'passed',
        detail: 'review step completed, findings not recorded',
      },
      { reviewer: 'coderabbit', status: 'waiting', detail: 'review step in progress' },
    ])
  })

  it('reports a duration of zero when a step duration cannot be measured', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed(
      [RUN_501_35_AT_NINETEEN],
      [
        workflowRunSpan('issue-501-35', '2026-10-26T19:00:00.000Z', '2026-10-26T19:05:00.000Z'),
        stepSpan('issue-501-35', 's1', 'implement', 'not-a-timestamp', '2026-10-26T19:03:00.000Z'),
        stepSpan(
          'issue-501-35',
          's2',
          'implement',
          '2026-10-26T19:03:00.000Z',
          '2026-10-26T19:03:00.000Z',
        ),
      ],
      [],
    )

    const [summary] = (await sandbox.loader.loadRunSummaries()).runs

    expect(summary?.steps.map((step) => step.durationSeconds)).toStrictEqual([0])
  })

  it('throws a row parse error when a snapshot row does not match the record shape', async () => {
    const sandbox = new SandboxDatabase()
    sandbox.seed([RUN_501_35_AT_NINETEEN], [], [])
    sandbox.execute("update mastra_workflow_snapshot set run_id = ''")

    await expect(sandbox.loader.loadRunSummaries()).rejects.toThrow(MastraRowParseError)
  })
})
