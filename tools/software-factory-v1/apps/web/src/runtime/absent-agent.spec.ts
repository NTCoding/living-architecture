import type { PlanningStage } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { absentAgentIn } from './absent-agent'
import type { RuntimeReportReading } from './use-runtime-report'

const LAST_SEEN_AT = '2026-11-29T09:00:00.000Z'
const MINUTE = 60_000

function readingAfter(
  minutes: number,
  report: Partial<RuntimeReportReading['report']> = {},
): RuntimeReportReading {
  return {
    readAt: Date.parse(LAST_SEEN_AT) + minutes * MINUTE,
    report: {
      environment: 'repository',
      readOnly: false,
      agentMode: 'connected',
      agentLastSeenAt: LAST_SEEN_AT,
      ...report,
    },
  }
}

describe('absentAgentIn', () => {
  it('finds no absent agent before the factory has answered', () => {
    expect(absentAgentIn(undefined, 'prd')).toBeUndefined()
  })

  it('finds no absent agent when the factory starts its own agent', () => {
    const reading = readingAfter(0, { agentMode: 'pi', agentLastSeenAt: null })

    expect(absentAgentIn(reading, 'prd')).toBeUndefined()
  })

  it('knows when no agent has ever looked for work', () => {
    expect(absentAgentIn(readingAfter(0, { agentLastSeenAt: null }), 'prd')).toStrictEqual({
      kind: 'never-seen',
    })
  })

  it.each([
    { stage: 'prd', minutes: 30 },
    { stage: undefined, minutes: 30 },
    { stage: 'architecture', minutes: 60 },
  ] as const)(
    'counts an agent as present for $minutes minutes when the stage is $stage',
    ({
      stage,
      minutes,
    }: {
      readonly stage: PlanningStage | undefined
      readonly minutes: number
    }) => {
      expect(absentAgentIn(readingAfter(minutes), stage)).toBeUndefined()
    },
  )

  it.each([
    { stage: 'prd', minutes: 31 },
    { stage: undefined, minutes: 31 },
    { stage: 'architecture', minutes: 61 },
  ] as const)(
    'counts an agent as gone after $minutes minutes when the stage is $stage',
    ({
      stage,
      minutes,
    }: {
      readonly stage: PlanningStage | undefined
      readonly minutes: number
    }) => {
      expect(absentAgentIn(readingAfter(minutes), stage)).toStrictEqual({
        kind: 'gone-quiet',
        lastSeenAt: LAST_SEEN_AT,
      })
    },
  )
})
