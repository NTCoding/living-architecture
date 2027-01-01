import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { newestRunSettings, runStatusSignal } from './run-status-signal'

const RUN: ExecutionRunSummary = {
  runId: 'issue-511',
  issueNumber: 511,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

function settingsWith(model: string): NonNullable<ExecutionRunSummary['settings']> {
  return { model, observerModel: 'demo/observer', thinking: 'high' }
}

describe('runStatusSignal', () => {
  it.each([
    { run: { status: 'queued' }, label: 'Queued' },
    { run: { status: 'running' }, label: 'Working' },
    { run: { status: 'running', hasAnomaly: true }, label: 'Slow step' },
    { run: { status: 'running', boardColumn: 'human-review' }, label: 'Ready for your review' },
    { run: { status: 'suspended' }, label: 'Waiting for you' },
    { run: { status: 'failed' }, label: 'Failed' },
    { run: { status: 'completed' }, label: 'Finished' },
  ] as const)('says "$label" for $run', ({ run, label }) => {
    expect(runStatusSignal({ ...RUN, ...run }).label).toBe(label)
  })
})

describe('newestRunSettings', () => {
  it('takes the settings that the person used last', () => {
    const settings = newestRunSettings([
      { ...RUN, settings: settingsWith('demo/old'), updatedAt: '2026-11-01T09:00:00.000Z' },
      { ...RUN, settings: settingsWith('demo/new'), updatedAt: '2026-11-02T09:00:00.000Z' },
      { ...RUN, updatedAt: '2026-11-03T09:00:00.000Z' },
    ])

    expect(settings?.model).toBe('demo/new')
  })

  it('has no settings before the first ticket is started', () => {
    expect(newestRunSettings([])).toBeUndefined()
  })
})
