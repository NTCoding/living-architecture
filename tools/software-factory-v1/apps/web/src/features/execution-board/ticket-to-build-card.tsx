import type {
  BlockingTicket,
  TicketReadiness,
  TicketToBuild,
} from '@software-factory/kanban-boards-published-language'
import type { ReactElement } from 'react'
import { CadCard, StatusSignal } from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import type { RunToStart } from './start-run-dialog'

/** @riviere-role ui-component */
export interface TicketToBuildProps {
  readonly ticket: TicketToBuild
  readonly onOpen: (issueNumber: number) => void
}

const TONES: Readonly<Record<TicketReadiness, SignalTone>> = {
  ready: 'teal',
  blocked: 'amber',
  taken: 'neutral',
}

function listed(names: readonly string[]): string {
  return new Intl.ListFormat('en-GB').format(names)
}

function nameOfBlockingTicket({ issueNumber, title }: BlockingTicket): string {
  return issueNumber === undefined ? title : `#${String(issueNumber)}`
}

function reasonToWait(ticket: TicketToBuild): string | undefined {
  switch (ticket.readiness) {
    case 'ready':
      return undefined
    case 'blocked':
      return `Blocked by ${listed(ticket.blockedBy.map(nameOfBlockingTicket))}`
    case 'taken':
      return `Taken by ${listed(ticket.takenBy)}`
  }
}

function warningAbout(ticket: TicketToBuild): RunToStart['warning'] {
  switch (ticket.readiness) {
    case 'ready':
      return undefined
    case 'blocked': {
      const has = ticket.blockedBy.length === 1 ? 'has' : 'have'
      return {
        title: 'This ticket is blocked',
        message: `${listed(ticket.blockedBy.map(nameOfBlockingTicket))} ${has} to be finished first.`,
      }
    }
    case 'taken':
      return {
        title: 'This ticket is already taken',
        message: `Taken by ${listed(ticket.takenBy)}.`,
      }
  }
}

function placeOf(ticket: TicketToBuild): string {
  return `#${String(ticket.issueNumber)} · ${ticket.epicCode ?? 'no epic'}`
}

function readinessLabel(ticket: TicketToBuild): string {
  return ticket.recommended ? 'NEXT' : ticket.readiness.toUpperCase()
}

/** @riviere-role ui-component */
export function runForTicket(ticket: TicketToBuild): RunToStart {
  return {
    work: 'build-issue',
    number: ticket.issueNumber,
    title: ticket.title,
    epicSlug: ticket.epicSlug,
    warning: warningAbout(ticket),
  }
}

/** @riviere-role ui-component */
export function TicketToBuildCard({ ticket, onOpen }: Readonly<TicketToBuildProps>): ReactElement {
  return (
    <CadCard
      code={placeOf(ticket)}
      statusLabel={readinessLabel(ticket)}
      statusTone={TONES[ticket.readiness]}
      title={ticket.title}
      summary={reasonToWait(ticket)}
      onClick={() => {
        onOpen(ticket.issueNumber)
      }}
    />
  )
}

/** @riviere-role ui-component */
export function TicketToBuildRow({ ticket, onOpen }: Readonly<TicketToBuildProps>): ReactElement {
  return (
    <button
      type="button"
      onClick={() => {
        onOpen(ticket.issueNumber)
      }}
      className="grid w-full cursor-pointer grid-cols-[104px_160px_1fr] items-baseline gap-3 px-3.5 py-2.5 text-left hover:bg-white/90"
    >
      <span className="truncate font-mono text-[11px] text-[var(--cad-ink-2)]">
        {placeOf(ticket)}
      </span>
      <StatusSignal label={readinessLabel(ticket)} tone={TONES[ticket.readiness]} />
      <span className="flex flex-wrap items-baseline gap-x-3">
        <span className="font-head text-[13.5px] font-bold text-[var(--cad-ink)]">
          {ticket.title}
        </span>
        <span className="text-[12px] text-[var(--cad-ink-2)]">{reasonToWait(ticket)}</span>
      </span>
    </button>
  )
}
