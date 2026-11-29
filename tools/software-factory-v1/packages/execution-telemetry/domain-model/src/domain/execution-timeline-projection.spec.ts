import { describe, expect, it } from 'vitest'
import { ExecutionRunNotFoundError, projectExecutionTimeline } from '../index'

describe('execution-telemetry domain-model', () => {
  it('classifies steps exceeding the 20m anomaly budget and computes proportional segments', () => {
    const projected = projectExecutionTimeline({
      runId: 'run-409',
      issueNumber: 409,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Load named workflow',
      status: 'running',
      boardColumn: 'ai-review',
      totalDurationSeconds: 2400,
      hasAnomaly: false,
      steps: [
        {
          step: 'implement',
          label: 'Implement',
          durationSeconds: 600,
          isAnomaly: false,
          status: 'completed',
        },
        {
          step: 'ai-review',
          label: 'AI Review',
          durationSeconds: 1800,
          isAnomaly: false,
          status: 'running',
        },
      ],
      verdicts: [],
      updatedAt: '2026-11-28T11:30:00.000Z',
    })

    expect(projected.run.hasAnomaly).toBe(true)
    expect(projected.run.steps[1]?.status).toBe('anomaly')
    expect(projected.segments.map((segment) => segment.percentage)).toStrictEqual([25, 75])
  })

  it('handles zero-duration steps, suspended anomalies, and run-not-found errors', () => {
    const projected = projectExecutionTimeline(
      {
        runId: 'run-411',
        issueNumber: 411,
        epicSlug: 'riviere-extraction-workflows-v1',
        title: 'Persist checkpoints',
        status: 'suspended',
        boardColumn: 'implementing',
        totalDurationSeconds: 0,
        hasAnomaly: false,
        steps: [
          {
            step: 'implement',
            label: 'Implement',
            durationSeconds: 0,
            isAnomaly: false,
            status: 'suspended',
          },
        ],
        verdicts: [],
        updatedAt: '2026-11-28T11:30:00.000Z',
      },
      -1,
    )
    const err = new ExecutionRunNotFoundError('run-999')

    expect(projected.segments[0]?.percentage).toBe(0)
    expect(projected.segments[0]?.status).toBe('suspended')
    expect(err.message).toContain('run-999')
  })
})
