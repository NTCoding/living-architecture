import type { StepTiming } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { runWith } from './__fixtures__/client-with-run'
import { plannedStops, stopsOfRun } from './timeline-stops'

function stepWith(step: Partial<StepTiming>): StepTiming {
  return {
    step: 'ai-review',
    label: 'AI review 1',
    durationSeconds: 65,
    status: 'completed',
    ...step,
  }
}

function newestStop(step: Partial<StepTiming>) {
  return stopsOfRun(runWith({ steps: [stepWith(step)] }))[0]
}

describe('plannedStops', () => {
  it('contains what happens in every step', () => {
    expect(plannedStops().map(({ label, does }) => `${label}: ${String(does)}`)).toStrictEqual([
      'Setup: Creates a branch',
      'Plan: An agent writes the plan',
      'Implement: An agent writes the code and opens a pull request',
      'AI review: 4 agents review the code',
      'Your review: You review the pull request',
    ])
  })
})

describe('stopsOfRun', () => {
  it('has every review round and every fix, then the steps that are ahead', () => {
    const run = runWith({
      steps: [
        stepWith({ step: 'setup', label: 'Setup' }),
        stepWith({ step: 'plan', label: 'Plan' }),
        stepWith({ step: 'implement', label: 'Implement' }),
        stepWith({ findings: 3 }),
        stepWith({ step: 'fix', label: 'Fix', fixed: 3 }),
        stepWith({ label: 'AI review 2', status: 'running' }),
      ],
    })

    expect(stopsOfRun(run).map(({ label, state }) => `${label}: ${state}`)).toStrictEqual([
      'Setup: done',
      'Plan: done',
      'Implement: done',
      'AI review 1: feedback',
      'Fix: done',
      'AI review 2: active',
      'Your review: pending',
    ])
  })

  it('has every step ahead while the run has no steps', () => {
    expect(stopsOfRun(runWith({})).map(({ state }) => state)).toStrictEqual(
      Array.from({ length: 5 }, () => 'pending'),
    )
  })

  it.each<{ step: Partial<StepTiming>; note: string }>([
    { step: { findings: 0 }, note: 'approved' },
    { step: { findings: 1 }, note: '1 finding' },
    { step: { findings: 3 }, note: '3 findings' },
    { step: { step: 'fix', fixed: 2 }, note: '2 fixed' },
    { step: { step: 'github-checks', findings: 0 }, note: 'passed' },
    { step: { step: 'github-checks', findings: 2 }, note: '2 failed' },
    { step: { status: 'suspended' }, note: 'requires attention' },
    { step: { status: 'failed' }, note: 'requires attention' },
  ])('has the note "$note"', ({ step, note }) => {
    expect(newestStop(step)?.note).toBe(note)
  })

  it.each([
    { status: 'completed' as const, time: '1m 05s' },
    { status: 'running' as const, time: '1m 05s' },
    { status: 'suspended' as const, time: 'stopped at 1m 05s' },
    { status: 'failed' as const, time: 'failed at 1m 05s' },
    { status: 'pending' as const, time: undefined },
  ])('has the time "$time" for a $status step', ({ status, time }) => {
    expect(newestStop({ status })?.time).toBe(time)
  })

  it('marks your review as the step where the ticket is now', () => {
    expect(newestStop({ step: 'human-review', label: 'Your review' })).toStrictEqual({
      label: 'Your review',
      state: 'active',
    })
  })

  it('has nothing ahead once the issue is closed', () => {
    const steps = [stepWith({ step: 'human-review', label: 'Your review' })]

    expect(stopsOfRun(runWith({ issueClosed: true, steps }))).toStrictEqual([
      { label: 'Your review', state: 'done' },
    ])
  })
})
