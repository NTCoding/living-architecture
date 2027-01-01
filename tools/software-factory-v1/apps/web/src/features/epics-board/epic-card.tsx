import type { AllEpicsCard } from '@software-factory/kanban-boards-published-language'
import {
  PLANNING_REQUEST_NAMES,
  PLANNING_STAGE_NAMES,
  PLANNING_STAGES,
} from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { CadCard, counted, DateText, ProgressBar } from '../../design-system/primitives'
import { waitingForAgentLabel } from '../../runtime/absent-agent'

/** The last stage says that planning is complete, so it is no work of its own. */
const WORKING_STAGE_COUNT = PLANNING_STAGES.length - 1

/** @riviere-role ui-component */
export interface EpicCardProps {
  readonly epic: AllEpicsCard
  /** False while GitHub gives no answer, because nobody knows then which tickets are merged. */
  readonly ticketsKnown: boolean
  readonly agentIsAbsent: boolean
  readonly onOpen: () => void
}

function EpicProgress({
  epic,
  ticketsKnown,
}: Readonly<Pick<EpicCardProps, 'epic' | 'ticketsKnown'>>): ReactElement {
  if (epic.column === 'planning') {
    const finishedStages = PLANNING_STAGES.indexOf(epic.stage)
    return (
      <ProgressBar
        label={PLANNING_STAGE_NAMES[epic.stage]}
        count={`Stage ${String(finishedStages + 1)} of ${String(WORKING_STAGE_COUNT)}`}
        done={finishedStages}
        total={WORKING_STAGE_COUNT}
      />
    )
  }
  return (
    <ProgressBar
      label="Tickets"
      count={
        ticketsKnown
          ? `${String(epic.mergedTicketCount)} of ${String(epic.totalTicketCount)} merged`
          : counted(epic.totalTicketCount, 'ticket')
      }
      done={ticketsKnown ? epic.mergedTicketCount : 0}
      total={epic.totalTicketCount}
    />
  )
}

/**
 * Every ticket is merged, so only the person can finish the epic.
 * @riviere-role ui-component
 */
export function isReadyToShip(epic: AllEpicsCard): boolean {
  return (
    epic.column === 'in-progress' &&
    epic.totalTicketCount > 0 &&
    epic.mergedTicketCount === epic.totalTicketCount
  )
}

function newsOf(epic: AllEpicsCard): string | undefined {
  return epic.openThreadCount > 0 ? counted(epic.openThreadCount, 'open comment') : undefined
}

/** What the person has to do, if anything. */
function requestOf({
  epic,
  ticketsKnown,
  agentIsAbsent,
}: Readonly<Omit<EpicCardProps, 'onOpen'>>): string | undefined {
  if (epic.request !== undefined) {
    return PLANNING_REQUEST_NAMES[epic.request]
  }
  if (epic.column === 'planning') {
    return waitingForAgentLabel(agentIsAbsent)
  }
  if (epic.waitingTicketCount > 0) {
    return counted(epic.waitingTicketCount, 'ticket waits for you', 'tickets wait for you')
  }
  return ticketsKnown && isReadyToShip(epic) ? 'Ready to ship' : undefined
}

/** @riviere-role ui-component */
export function EpicCard({
  epic,
  ticketsKnown,
  agentIsAbsent,
  onOpen,
}: Readonly<EpicCardProps>): ReactElement {
  return (
    <CadCard
      code={epic.code}
      title={epic.title}
      summary={epic.summary}
      statusLabel={requestOf({ epic, ticketsKnown, agentIsAbsent })}
      statusTone="amber"
      footerLeft={
        <>
          Updated <DateText iso={epic.updatedAt} />
        </>
      }
      footerRight={newsOf(epic)}
      onClick={onOpen}
    >
      <EpicProgress epic={epic} ticketsKnown={ticketsKnown} />
    </CadCard>
  )
}
