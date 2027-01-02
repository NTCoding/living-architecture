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
      title: 'Load a named workflow',
      status: 'running',
      boardColumn: 'ai-review',
      totalDurationSeconds: 2622,
      conversations: [],
      reviewFindings: [],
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
        conversations: [],
        reviewFindings: [],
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
      replies: ['approve', 'answer'],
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
      conversations: [],
      reviewFindings: [],
      steps: [],
      verdicts: [],
      updatedAt: '2026-11-28T11:30:00.000Z',
    })

    expect(parsed).toMatchObject({ success: true, data: { waitsFor } })
  })

  it('accepts a run with a conversation, an activity and a worktree', () => {
    const conversation = {
      kind: 'problem',
      title: '3 old files have no stage',
      raisedBy: 'implementer',
      context: 'The 3 files were written before stages existed.',
      request: 'Can I delete these 3 files?',
      needs: 'I need a yes, or the files that I have to keep.',
      messages: [{ from: 'person', text: 'Which files?', at: '2026-11-28T11:20:00.000Z' }],
      resolved: false,
      number: 1,
    } as const
    const details = {
      conversations: [conversation],
      activity: { doing: 'Running', subject: 'pnpm nx test' },
      worktree: '.factory/worktrees/issue-409-1',
      reviewFindings: [
        {
          foundIn: 'AI review 1',
          reviewer: 'code-review',
          problem: 'The name is vague.',
          status: 'open',
          url: 'https://github.com/NTCoding/living-architecture/pull/431#discussion_r1',
        },
      ],
    }

    expect(
      parseExecutionRunSummary({
        runId: 'issue-409-1',
        issueNumber: 409,
        status: 'suspended',
        boardColumn: 'implementing',
        ...details,
        totalDurationSeconds: 60,
        steps: [],
        verdicts: [],
        updatedAt: '2026-11-28T11:30:00.000Z',
      }),
    ).toMatchObject({ success: true, data: details })
  })

  it('rejects a run summary with an empty run id', () => {
    expect(parseExecutionRunSummary({ runId: '' }).success).toBe(false)
  })
})
