import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { describe, expect, it } from 'vitest'
import { AttributedRun } from './attributed-run'

const RUN: ExecutionRunSummary = {
  runId: 'issue-501-35',
  issueNumber: 501,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 600,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-10-26T19:30:00.000Z',
}

const EPIC = { slug: 'software-factory-ux', githubIssueNumbers: [501, 502] }

const TICKET = {
  number: 501,
  title: 'Living CAD shell, navy command bar and X-axis ruler',
  url: 'https://github.com/NTCoding/living-architecture/issues/501',
  state: 'open',
} as const

describe('AttributedRun', () => {
  it('has the slug of the epic that lists the issue of the run', () => {
    const run = AttributedRun.fromRun(RUN, { epics: [EPIC], tickets: [] })

    expect(run.toSummary()).toStrictEqual({ ...RUN, epicSlug: 'software-factory-ux' })
  })

  it('has the title with the link of the ticket of the run', () => {
    const run = AttributedRun.fromRun(RUN, { epics: [], tickets: [TICKET] })

    expect(run.toSummary()).toStrictEqual({
      ...RUN,
      title: TICKET.title,
      issueUrl: TICKET.url,
      issueClosed: false,
    })
  })

  it('has a closed issue when its ticket is closed', () => {
    const run = AttributedRun.fromRun(RUN, {
      epics: [],
      tickets: [{ ...TICKET, state: 'closed' }],
    })

    expect(run.toSummary().issueClosed).toBe(true)
  })

  it('is the recorded run when neither an epic nor a ticket matches', () => {
    const run = AttributedRun.fromRun(RUN, {
      epics: [{ ...EPIC, githubIssueNumbers: [777] }],
      tickets: [{ ...TICKET, number: 777 }],
    })

    expect(run.toSummary()).toStrictEqual(RUN)
  })
})
