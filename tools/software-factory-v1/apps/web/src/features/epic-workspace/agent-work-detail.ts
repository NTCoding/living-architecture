import type { PlanningStage } from '@software-factory/planning-published-language'
import type { RuntimeReportReading } from '../../runtime/use-runtime-report'

const DESIGN_WORK = 'Three agents are each designing an option. This can take up to 30 minutes.'

function lastSeenDetail(reading: RuntimeReportReading | undefined): string | undefined {
  const lastSeenAt = reading?.report.agentLastSeenAt
  return lastSeenAt === undefined || lastSeenAt === null
    ? undefined
    : `The agent started at ${new Date(lastSeenAt).toTimeString().slice(0, 5)}.`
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
