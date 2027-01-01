import { describe, expect, it } from 'vitest'
import {
  EXECUTION_BOARD_COLUMNS,
  EXECUTION_RUN_STATUSES,
  parseExecutionRunSummary,
} from './execution-run'

describe('EXECUTION_RUN_STATUSES', () => {
  it('lists the 5 statuses from queued to failed', () => {
    expect(EXECUTION_RUN_STATUSES).toStrictEqual([
      'queued',
      'running',
      'suspended',
      'completed',
      'failed',
    ])
  })
})

describe('EXECUTION_BOARD_COLUMNS', () => {
  it('lists the 4 columns in board order', () => {
    expect(EXECUTION_BOARD_COLUMNS).toStrictEqual([
      'queued',
      'implementing',
      'ai-review',
      'human-review',
    ])
  })
})

describe('parseExecutionRunSummary', () => {
  it('accepts a complete run summary', () => {
    const parsed = parseExecutionRunSummary({
      runId: 'run-409',
      issueNumber: 409,
      epicSlug: 'riviere-extraction-workflows-v1',
      title: 'Load named workflow',
      status: 'running',
      boardColumn: 'ai-review',
      totalDurationSeconds: 2622,
      hasAnomaly: true,
      steps: [],
      verdicts: [],
      updatedAt: '2026-11-28T11:30:00.000Z',
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts a run with the checks that failed on GitHub', () => {
    const githubChecks = {
      status: 'failed',
      failed: [{ name: 'main', url: 'https://github.test/checks/main' }],
    } as const

    expect(
      parseExecutionRunSummary({
        runId: 'run-409',
        issueNumber: 409,
        status: 'running',
        boardColumn: 'ai-review',
        totalDurationSeconds: 2622,
        hasAnomaly: false,
        steps: [],
        verdicts: [],
        githubChecks,
        updatedAt: '2026-11-28T11:30:00.000Z',
      }),
    ).toMatchObject({ success: true, data: { githubChecks } })
  })

  it('accepts a suspended run with what it waits for', () => {
    const waitsFor = {
      kind: 'plan',
      text: '# Plan',
      replies: ['approve', 'change'],
      number: 409,
      runId: 'issue-409-1',
      version: '07b24d77',
    } as const
    const parsed = parseExecutionRunSummary({
      runId: 'issue-409-1',
      issueNumber: 409,
      status: 'suspended',
      boardColumn: 'implementing',
      waitsFor,
      settings: { model: 'provider/model', observerModel: 'provider/observer', thinking: 'medium' },
      totalDurationSeconds: 60,
      hasAnomaly: false,
      steps: [],
      verdicts: [],
      updatedAt: '2026-11-28T11:30:00.000Z',
    })

    expect(parsed).toMatchObject({ success: true, data: { waitsFor } })
  })

  it('rejects a run summary with an empty run id', () => {
    expect(parseExecutionRunSummary({ runId: '' }).success).toBe(false)
  })
})
