import type {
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

function reasonToWait(ticket: TicketToBuild): string | undefined {
  switch (ticket.readiness) {
    case 'ready':
      return undefined
    case 'blocked':
      return `Waits for ${listed(ticket.waitsFor)}.`
    case 'taken':
      return `Taken by ${listed(ticket.takenBy)}.`
  }
}

function placeOf(ticket: TicketToBuild): string {
  const place = ticket.deliverableCode ?? ticket.kind
  return place === undefined
    ? `#${String(ticket.issueNumber)}`
    : `#${String(ticket.issueNumber)} · ${place}`
}

function readinessLabel(ticket: TicketToBuild): string {
  return ticket.recommended ? 'BUILD NEXT' : ticket.readiness.toUpperCase()
}

/** @riviere-role ui-component */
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

/** @riviere-role ui-component */
export interface TicketToBuildCardProps extends TicketToBuildProps {
  /** Undefined when the ticket belongs to no epic. */
  readonly epicCode: string | undefined
}

/** @riviere-role ui-component */
export function TicketToBuildCard({
  ticket,
  epicCode,
  onOpen,
}: Readonly<TicketToBuildCardProps>): ReactElement {
  return (
    <CadCard
      code={placeOf(ticket)}
      statusLabel={readinessLabel(ticket)}
      statusTone={TONES[ticket.readiness]}
      title={ticket.title}
      summary={reasonToWait(ticket)}
      footerLeft={epicCode ?? 'No epic'}
      footerRight="Start →"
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
      className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/90"
    >
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
        <span className="font-mono text-[11px] font-bold text-[var(--cad-blue-ink)]">
          {placeOf(ticket)}
        </span>
        <span className="font-head text-[13.5px] font-bold text-[var(--cad-ink)]">
          {ticket.title}
        </span>
      </span>
      <span className="flex items-center gap-3 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
        <span>{reasonToWait(ticket)}</span>
        <StatusSignal label={readinessLabel(ticket)} tone={TONES[ticket.readiness]} />
        <span className="text-[var(--cad-blue-ink)]">Start →</span>
      </span>
    </button>
  )
}
