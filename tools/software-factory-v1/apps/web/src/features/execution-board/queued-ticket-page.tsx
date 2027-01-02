import type { RunSettings } from '@software-factory/execution-telemetry-published-language'
import type {
  BlockingTicket,
  TicketToBuild,
} from '@software-factory/kanban-boards-published-language'
import { useState, type ReactElement } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  Button,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  WorkingIndicator,
} from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { StartRunDialog } from './start-run-dialog'
import { TicketHeader } from './ticket-header'
import { listed } from './ticket-status'
import { TicketTimeline } from './ticket-timeline'
import { runForTicket } from './ticket-to-build-card'
import { plannedStops } from './timeline-stops'
import { useQueuedTicket } from './use-queued-ticket'

function BlockingTicketLink({
  ticket: { issueNumber, title },
}: Readonly<{ readonly ticket: BlockingTicket }>): ReactElement {
  return issueNumber === undefined ? (
    <>{title}</>
  ) : (
    <Link
      to={`/in-progress?issue=${String(issueNumber)}`}
      className="text-[var(--cad-blue-ink)] underline underline-offset-2"
    >
      #{String(issueNumber)} {title}
    </Link>
  )
}

function BlockingTickets({
  tickets,
}: Readonly<{ readonly tickets: readonly BlockingTicket[] }>): ReactElement {
  const [first, ...others] = tickets
  if (first !== undefined && others.length === 0) {
    return (
      <p>
        <BlockingTicketLink ticket={first} /> has to be finished first.
      </p>
    )
  }
  return (
    <>
      <p>These tickets have to be finished first:</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5">
        {tickets.map((ticket) => (
          <li key={ticket.title}>
            <BlockingTicketLink ticket={ticket} />
          </li>
        ))}
      </ul>
    </>
  )
}

/** Why the person may not want to start the ticket yet. It belongs right above the button. */
function ReasonToWait({
  ticket,
}: Readonly<{ readonly ticket: TicketToBuild }>): ReactElement | null {
  switch (ticket.readiness) {
    case 'ready':
      return null
    case 'blocked':
      return <BlockingTickets tickets={ticket.blockedBy} />
    case 'taken':
      return <p>{`This ticket is already taken by ${listed(ticket.takenBy)}.`}</p>
  }
}

function QueuedTicket({
  ticket,
  settings,
}: Readonly<{
  readonly ticket: TicketToBuild
  readonly settings: RunSettings | undefined
}>): ReactElement {
  const { notifyMutation } = useFactoryRuntime()
  const [asking, setAsking] = useState(false)
  const [started, setStarted] = useState(false)
  const [notice, setNotice] = useState<string | undefined>(undefined)
  const { epicSlug } = ticket

  return (
    <div className="space-y-4" data-testid={`queued-ticket-${String(ticket.issueNumber)}`}>
      <TicketHeader
        title={ticket.title}
        issueNumber={ticket.issueNumber}
        issueUrl={ticket.issueUrl}
        epic={
          epicSlug === undefined
            ? undefined
            : { slug: epicSlug, title: ticket.epicTitle ?? epicSlug }
        }
      />
      {notice === undefined ? null : (
        <ErrorNotice severity="warning" title="The agents have started" message={notice} />
      )}
      <GlassPanel elevated>
        <section aria-label="Status of the ticket">
          <h2 className="font-head text-[16px] font-bold text-[var(--cad-ink)]">Not started</h2>
          <div className="mt-4">
            <TicketTimeline stops={plannedStops()} />
          </div>
          <div className="mt-4 border-t border-[var(--cad-line-soft)] pt-3">
            {started ? (
              <WorkingIndicator label="The agents are starting" />
            ) : (
              <>
                <div className="mb-3 text-[13px] leading-5 text-[var(--cad-ink)] empty:hidden">
                  <ReasonToWait ticket={ticket} />
                </div>
                <Button
                  variant={ticket.readiness === 'ready' ? 'primary' : 'secondary'}
                  onClick={() => {
                    setAsking(true)
                  }}
                >
                  Implement this ticket
                </Button>
              </>
            )}
          </div>
        </section>
      </GlassPanel>
      {asking ? (
        <StartRunDialog
          run={runForTicket(ticket)}
          settings={settings}
          onClose={() => {
            setAsking(false)
          }}
          onStarted={(startNotice) => {
            setAsking(false)
            setStarted(true)
            setNotice(startNotice)
            notifyMutation()
          }}
        />
      ) : null}
    </div>
  )
}

/**
 * The page of a ticket that nobody started. It moves to the page of the run once the run is there.
 * @riviere-role ui-page
 */
export function QueuedTicketPage(): ReactElement {
  const { issueNumber } = useParams<{ issueNumber: string }>()
  const { ticket, run, settings, loading, errorMessage, retry } = useQueuedTicket(
    Number(issueNumber),
  )

  if (run !== undefined) {
    return <Navigate to={`/in-progress/${encodeURIComponent(run.runId)}`} replace />
  }
  if (ticket !== undefined) {
    return <QueuedTicket ticket={ticket} settings={settings} />
  }
  if (errorMessage !== undefined) {
    return (
      <ErrorNotice
        title="The ticket failed to load"
        message={errorMessage}
        action={
          <Button size="sm" onClick={retry}>
            Retry
          </Button>
        }
      />
    )
  }
  return loading ? (
    <GlassPanel padding="sm">
      <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">LOADING THE TICKET…</span>
    </GlassPanel>
  ) : (
    <EmptyState
      title="Ticket not found"
      description="It may be closed or already started. Look for it on the In Progress page."
    />
  )
}
