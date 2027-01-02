import { describe, expect, it } from 'vitest'
import type { RuntimeReportReading } from '../../runtime/use-runtime-report'
import { agentWorkDetail } from './agent-work-detail'

const LAST_SEEN = new Date(2026, 11, 31, 23, 44, 9)

function readingWith(agentLastSeenAt: string | null): RuntimeReportReading {
  return {
    report: { environment: 'repository', readOnly: false, agentMode: 'connected', agentLastSeenAt },
    readAt: LAST_SEEN.getTime() + 60_000,
  }
}

describe('agentWorkDetail', () => {
  it('returns when the agent took the work', () => {
    expect(
      agentWorkDetail({
        reading: readingWith(LAST_SEEN.toISOString()),
        stage: 'prd',
        answersSent: true,
      }),
    ).toBe('The agent started at 23:44.')
  })

  it('explains the long wait once the answers of the architecture stage are sent', () => {
    expect(agentWorkDetail({ reading: undefined, stage: 'architecture', answersSent: true })).toBe(
      'Three agents are each designing an option. This can take up to 30 minutes.',
    )
  })

  it('leaves the designers out while the agent writes the first questions', () => {
    expect(
      agentWorkDetail({ reading: undefined, stage: 'architecture', answersSent: false }),
    ).toBeUndefined()
  })

  it('returns nothing when no agent has been here', () => {
    expect(
      agentWorkDetail({ reading: readingWith(null), stage: 'prd', answersSent: true }),
    ).toBeUndefined()
  })
})
