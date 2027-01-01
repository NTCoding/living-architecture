import type { TicketToBuild } from '@software-factory/kanban-boards-published-language'
import { epicTitleOf, type EpicTitles } from './epic-titles'
import type { RunStatusSignal } from './run-status-signal'
import type { RunToStart } from './start-run-dialog'

function listed(names: readonly string[]): string {
  return new Intl.ListFormat('en-GB').format(names)
}

/** @riviere-role ui-state-hook */
export function readinessSignal(ticket: TicketToBuild): RunStatusSignal {
  switch (ticket.readiness) {
    case 'ready':
      return ticket.recommended
        ? { label: 'Start this next', tone: 'cobalt' }
        : { label: 'Ready to start', tone: 'teal' }
    case 'blocked':
      return { label: 'Blocked', tone: 'neutral' }
    case 'taken':
      return { label: 'Taken', tone: 'neutral' }
  }
}

/** @riviere-role ui-state-hook */
export function reasonToWait(ticket: TicketToBuild): string | undefined {
  switch (ticket.readiness) {
    case 'ready':
      return undefined
    case 'blocked':
      return `Waits for ${listed(ticket.waitsFor)}.`
    case 'taken':
      return `Taken by ${listed(ticket.takenBy)}.`
  }
}

/**
 * A ticket belongs to an epic, or it stands alone and has a kind such as “bug”.
 * @riviere-role ui-state-hook
 */
export function originOf(ticket: TicketToBuild, epicTitles: EpicTitles): string {
  const epicTitle = epicTitleOf(epicTitles, ticket.epicSlug)
  return ticket.epicSlug === undefined && ticket.kind !== undefined
    ? `${epicTitle}, ${ticket.kind}`
    : epicTitle
}

/** @riviere-role ui-state-hook */
export function runForTicket(ticket: TicketToBuild): RunToStart {
  return {
    work: 'build-issue',
    number: ticket.issueNumber,
    title: ticket.title,
    url: ticket.issueUrl,
    epicSlug: ticket.epicSlug,
    warning: reasonToWait(ticket),
  }
}
