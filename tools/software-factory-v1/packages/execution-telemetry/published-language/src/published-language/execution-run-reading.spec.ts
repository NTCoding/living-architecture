import { describe, expect, it } from 'vitest'
import type { ExecutionRunSummary } from './execution-run'
import { ExecutionRunReading } from './execution-run-reading'

const RUN: ExecutionRunSummary = {
  runId: 'issue-409-1',
  issueNumber: 409,
  status: 'running',
  boardColumn: 'ai-review',
  totalDurationSeconds: 2000,
  hasAnomaly: false,
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-28T10:00:00.000Z',
}

describe('ExecutionRunReading', () => {
  it.each([
    {
      situation: 'the agents wait for the review of the person',
      run: { boardColumn: 'human-review' },
      ready: true,
    },
    { situation: 'the agents still review', run: {}, ready: false },
    {
      situation: 'the agents finished a pull request',
      run: { status: 'completed', prNumber: 431 },
      ready: true,
    },
    {
      situation: 'the agents finished without a pull request',
      run: { status: 'completed' },
      ready: false,
    },
    {
      situation: 'the ticket is closed',
      run: { boardColumn: 'human-review', issueClosed: true },
      ready: false,
    },
  ] as const)('is ready for review: $ready, when $situation', ({ run, ready }) => {
    expect(ExecutionRunReading.fromSummary({ ...RUN, ...run }).isReadyForReview()).toBe(ready)
  })

  it.each([
    { situation: 'the agents have a question', run: { status: 'suspended' }, waits: true },
    { situation: 'the agents failed', run: { status: 'failed' }, waits: true },
    {
      situation: 'the agents failed on a ticket that is closed now',
      run: { status: 'failed', issueClosed: true },
      waits: false,
    },
    {
      situation: 'the pull request is ready',
      run: { boardColumn: 'human-review' },
      waits: true,
    },
    { situation: 'the agents work', run: {}, waits: false },
  ] as const)('waits for the person: $waits, when $situation', ({ run, waits }) => {
    expect(ExecutionRunReading.fromSummary({ ...RUN, ...run }).waitsForPerson()).toBe(waits)
  })
})
