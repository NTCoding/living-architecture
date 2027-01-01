import type { PlanningStage } from '@software-factory/planning-published-language'
import type { RuntimeReportReading } from '../../runtime/use-runtime-report'

const DESIGN_WORK = '3 designers write an option each first. That can take half an hour.'

function lastSeenDetail(reading: RuntimeReportReading | undefined): string | undefined {
  const lastSeenAt = reading?.report.agentLastSeenAt
  return lastSeenAt === undefined || lastSeenAt === null
    ? undefined
    : `The agent was last here at ${new Date(lastSeenAt).toTimeString().slice(0, 5)} and comes back when it's done.`
}

/**
 * @riviere-role ui-state-hook
 * What a person needs to know to judge how long they will wait: when the agent took the work, and
 * why the follow-up questions of the architecture take much longer than those of any other stage.
 */
export function agentWorkDetail(input: {
  readonly reading: RuntimeReportReading | undefined
  readonly stage: PlanningStage | undefined
  readonly answersSent: boolean
}): string | undefined {
  const details = [
    input.stage === 'architecture' && input.answersSent ? DESIGN_WORK : undefined,
    lastSeenDetail(input.reading),
  ].filter((detail) => detail !== undefined)
  return details.length === 0 ? undefined : details.join(' ')
}
