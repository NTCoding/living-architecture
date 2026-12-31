import type {
  ExecutionRunSummary,
  StepTiming,
} from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { ExecutionTimeline } from './execution-timeline'

const IMPLEMENT: StepTiming = {
  step: 'implement',
  label: 'Implement',
  durationSeconds: 600,
  isAnomaly: false,
  status: 'completed',
}

const AI_REVIEW: StepTiming = {
  step: 'ai-review',
  label: 'AI Review',
  durationSeconds: 1800,
  isAnomaly: false,
  status: 'running',
}

const RUN: ExecutionRunSummary = {
  runId: 'run-409',
  issueNumber: 409,
  epicSlug: 'riviere-extraction-workflows-v1',
  title: 'Load named workflow',
  status: 'running',
  boardColumn: 'ai-review',
  totalDurationSeconds: 2400,
  hasAnomaly: false,
  steps: [IMPLEMENT, AI_REVIEW],
  verdicts: [],
  updatedAt: '2026-11-28T11:30:00.000Z',
}

describe('ExecutionTimeline', () => {
  it('marks the step that took longer than 20 minutes as an anomaly', () => {
    const statuses = ExecutionTimeline.fromRun(RUN)
      .run()
      .steps.map((step) => step.status)

    expect(statuses).toStrictEqual(['completed', 'anomaly'])
  })

  it('marks the run as anomalous when 1 of its steps is an anomaly', () => {
    expect(ExecutionTimeline.fromRun(RUN).run().hasAnomaly).toBe(true)
  })

  it('leaves a run without an anomalous step unchanged', () => {
    const run = { ...RUN, steps: [IMPLEMENT] }

    expect(ExecutionTimeline.fromRun(run).run()).toStrictEqual(run)
  })

  it('marks the run as anomalous when the recorded run already is', () => {
    const run = { ...RUN, hasAnomaly: true, steps: [IMPLEMENT] }

    expect(ExecutionTimeline.fromRun(run).run().hasAnomaly).toBe(true)
  })

  it('measures the steps against the given budget', () => {
    const statuses = ExecutionTimeline.fromRun(RUN, 300)
      .run()
      .steps.map((step) => step.status)

    expect(statuses).toStrictEqual(['anomaly', 'anomaly'])
  })

  it('divides the timeline in proportion to the step durations', () => {
    const percentages = ExecutionTimeline.fromRun(RUN)
      .segments()
      .map((segment) => segment.percentage)

    expect(percentages).toStrictEqual([25, 75])
  })
})
