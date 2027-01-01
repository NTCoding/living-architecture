import type {
  CommentThreadSnapshot,
  PlanningStageRailRow,
} from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { ErrorNotice, GlassPanel, WorkingIndicator } from '../../design-system/primitives'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'
import { AbsentAgentNotice } from './absent-agent-notice'
import type { AbsentAgent } from './absent-agent'

/** @riviere-role ui-component */
export interface IssueCreationNoticeProps {
  readonly row: PlanningStageRailRow
  readonly data: FactoryMilestoneTicketsData | undefined
  readonly threads: readonly CommentThreadSnapshot[]
  readonly absentAgent: AbsentAgent | undefined
}

/**
 * @riviere-role ui-component
 * Which deliverables still wait for their GitHub issue. A comment on the delivery plan stops the
 * agent, so the notice links to the plan while there is one. In this phase at least one deliverable
 * waits, so data in which none waits is older than the approval.
 */
export function IssueCreationNotice({
  row,
  data,
  threads,
  absentAgent,
}: Readonly<IssueCreationNoticeProps>): ReactElement | null {
  if (row.phase?.status !== 'preparing' || data === undefined) {
    return null
  }
  const deliverables = data.milestones.flatMap((milestone) => milestone.deliverables)
  const waiting = deliverables.filter((deliverable) => deliverable.ticketNumber === undefined)
  if (waiting.length === 0) {
    return null
  }
  const opened = `${String(deliverables.length - waiting.length)} of ${String(deliverables.length)} deliverables have their GitHub issue.`
  if (threads.some((thread) => thread.docType === 'delivery' && thread.status === 'open')) {
    return (
      <ErrorNotice
        severity="warning"
        title="The agent waits for you"
        message={`${opened} The delivery plan has an open comment. Resolve it, and the agent opens the next issue.`}
        action={
          <a
            href="?stage=delivery-planning"
            className="text-[12px] text-[var(--cad-blue-ink)] underline"
          >
            Open the delivery plan
          </a>
        }
      />
    )
  }
  const progress = `${opened} Still waiting: ${waiting.map((deliverable) => deliverable.code).join(', ')}.`
  if (absentAgent !== undefined) {
    return <AbsentAgentNotice absentAgent={absentAgent} waitingWork={progress} />
  }
  return (
    <GlassPanel elevated padding="md">
      <WorkingIndicator label="Opening the GitHub issues" />
      <p className="mt-2 mb-0 text-[12.5px] text-[var(--cad-ink)]">{progress}</p>
    </GlassPanel>
  )
}
