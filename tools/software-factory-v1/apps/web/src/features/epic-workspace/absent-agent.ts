import type { PlanningStage } from '@software-factory/planning-published-language'
import type { RuntimeReportReading } from '../../runtime/use-runtime-report'

const LONGEST_ANSWER = 30 * 60_000
const LONGEST_ARCHITECTURE_ANSWER = 60 * 60_000

/** @riviere-role ui-state-hook */
export type AbsentAgent =
  | { readonly kind: 'never-seen' }
  | { readonly kind: 'gone-quiet'; readonly lastSeenAt: string }

/**
 * @riviere-role ui-state-hook
 * An agent looks for work, takes a job and only looks again once the job is done. So an agent that
 * was here a few minutes ago is still at work, and one that has been away for longer has stopped.
 * The architecture stage gets more time, because several designers write an option each in it.
 */
export function absentAgentIn(
  reading: RuntimeReportReading | undefined,
  stage: PlanningStage | undefined,
): AbsentAgent | undefined {
  if (reading === undefined || reading.report.agentMode === 'pi') {
    return undefined
  }
  const lastSeenAt = reading.report.agentLastSeenAt
  if (lastSeenAt === null) {
    return { kind: 'never-seen' }
  }
  const longestAnswer = stage === 'architecture' ? LONGEST_ARCHITECTURE_ANSWER : LONGEST_ANSWER
  return reading.readAt - Date.parse(lastSeenAt) > longestAnswer
    ? { kind: 'gone-quiet', lastSeenAt }
    : undefined
}
