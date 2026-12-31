import type { RuntimeReportReading } from '../../runtime/use-runtime-report'

const LONGEST_ANSWER = 30 * 60_000

/** @riviere-role ui-state-hook */
export type AbsentAgent =
  | { readonly kind: 'never-seen' }
  | { readonly kind: 'gone-quiet'; readonly lastSeenAt: string }

/**
 * @riviere-role ui-state-hook
 * An agent looks for work, takes a job and only looks again once the job is done. So an agent that
 * was here a few minutes ago is still at work, and one that has been away for longer has stopped.
 */
export function absentAgentIn(reading: RuntimeReportReading | undefined): AbsentAgent | undefined {
  if (reading === undefined || reading.report.agentMode === 'pi') {
    return undefined
  }
  const lastSeenAt = reading.report.agentLastSeenAt
  if (lastSeenAt === null) {
    return { kind: 'never-seen' }
  }
  return reading.readAt - Date.parse(lastSeenAt) > LONGEST_ANSWER
    ? { kind: 'gone-quiet', lastSeenAt }
    : undefined
}
