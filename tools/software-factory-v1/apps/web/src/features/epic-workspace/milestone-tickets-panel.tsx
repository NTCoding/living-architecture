import type {
  ChangeRequest,
  MilestoneTicketGroup,
  ReviewDecision,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { Fragment, type ReactElement } from 'react'
import {
  DataTable,
  type DataTableRow,
  EmptyState,
  ErrorNotice,
  GlassPanel,
  StatusSignal,
  countedLabel,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'

/** @riviere-role ui-component */
export interface MilestoneTicketsPanelProps {
  readonly data: FactoryMilestoneTicketsData | undefined
  readonly loading: boolean
}

function resolveReviewTone(decision: ReviewDecision | undefined): SignalTone {
  if (decision === 'approved') {
    return 'teal'
  }
  if (decision === 'changes-requested') {
    return 'crimson'
  }
  return 'amber'
}

function resolveTicketTone(ticket: TrackedTicket | undefined): SignalTone {
  if (ticket?.state === 'closed') {
    return 'teal'
  }
  if (ticket?.state === 'open') {
    return 'cobalt'
  }
  return 'neutral'
}

function resolveTicketLabel(
  ticket: TrackedTicket | undefined,
  ticketNumber: number | undefined,
): string {
  if (ticket) {
    return ticket.state.toUpperCase()
  }
  if (ticketNumber === undefined) {
    return 'NO TICKET YET'
  }
  return 'STATUS UNKNOWN'
}

function pullRequestTone(pullRequest: ChangeRequest): SignalTone {
  switch (pullRequest.state) {
    case 'merged':
      return 'teal'
    case 'closed':
      return 'neutral'
    case 'open':
      return resolveReviewTone(pullRequest.reviewDecision)
  }
}

function pullRequestLabel(pullRequest: ChangeRequest): string {
  if (pullRequest.state !== 'open' || pullRequest.reviewDecision === undefined) {
    return pullRequest.state.toUpperCase()
  }
  return pullRequest.reviewDecision.replaceAll('-', ' ').toUpperCase()
}

function renderPullRequestBadges(changeRequests: readonly ChangeRequest[]): ReactElement {
  if (changeRequests.length === 0) {
    return <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">—</span>
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {changeRequests.map((pr) => (
        <a key={pr.number} href={pr.url} target="_blank" rel="noreferrer" className="no-underline">
          <StatusSignal
            label={`PR #${String(pr.number)} · ${pullRequestLabel(pr)}`}
            tone={pullRequestTone(pr)}
          />
        </a>
      ))}
    </div>
  )
}

function renderBoardLink(ticket: TrackedTicket): ReactElement {
  return (
    <a
      href={`/in-progress?issue=${String(ticket.number)}`}
      aria-label={`Show issue #${String(ticket.number)} on the board`}
      className="font-mono text-[11px] font-semibold text-[var(--cad-blue-ink)] no-underline hover:underline"
    >
      Show on the board →
    </a>
  )
}

function renderMergedCount(group: MilestoneTicketGroup): ReactElement {
  const finished = group.totalCount > 0 && group.mergedCount === group.totalCount
  return (
    <StatusSignal
      label={`${String(group.mergedCount)}/${String(group.totalCount)} MERGED`}
      tone={finished ? 'teal' : 'cobalt'}
    />
  )
}

function buildMilestoneRows(group: MilestoneTicketGroup): readonly DataTableRow[] {
  return group.deliverables.map((item) => {
    const ticketTone = resolveTicketTone(item.ticket)
    const ticketLabel = resolveTicketLabel(item.ticket, item.ticketNumber)

    return {
      key: `${group.code}-${item.code}`,
      primary: (
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="shrink-0 font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
              {item.code}
            </span>
            {item.ticket === undefined ? (
              <span className="text-[12.5px] font-medium text-[var(--cad-ink)]">{item.title}</span>
            ) : (
              <a
                href={item.ticket.url}
                target="_blank"
                rel="noreferrer"
                className="text-[12.5px] font-medium text-[var(--cad-ink)] no-underline hover:text-[var(--cad-blue-ink)] hover:underline"
              >
                {item.title}
              </a>
            )}
          </div>
        </div>
      ),
      secondary: (
        <div className="flex flex-wrap items-center gap-2">
          {item.ticket ? (
            <a
              href={item.ticket.url}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[11px] font-semibold text-[var(--cad-blue-ink)] no-underline hover:underline"
            >
              #{String(item.ticket.number)}
            </a>
          ) : (
            <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">
              {item.ticketNumber === undefined ? '—' : `#${String(item.ticketNumber)}`}
            </span>
          )}
          <StatusSignal label={ticketLabel} tone={ticketTone} />
          {renderPullRequestBadges(item.changeRequests)}
          {item.ticket?.state === 'open' ? renderBoardLink(item.ticket) : null}
        </div>
      ),
    }
  })
}

function buildUnassignedRows(tickets: readonly TrackedTicket[]): readonly DataTableRow[] {
  return tickets.map((ticket) => ({
    key: `ticket-${String(ticket.number)}`,
    primary: (
      <div className="flex items-baseline gap-2">
        <a
          href={ticket.url}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 font-mono text-[11px] font-semibold text-[var(--cad-blue-ink)] no-underline hover:underline"
        >
          #{String(ticket.number)}
        </a>
        <span className="text-[12.5px] text-[var(--cad-ink)]">{ticket.title}</span>
      </div>
    ),
    secondary: (
      <div className="flex items-center gap-2">
        <StatusSignal
          label={ticket.state.toUpperCase()}
          tone={ticket.state === 'closed' ? 'teal' : 'cobalt'}
        />
        <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
          {ticket.milestoneTitle ?? 'Unassigned'}
        </span>
      </div>
    ),
  }))
}

/** @riviere-role ui-component */
export function MilestoneTicketsPanel({
  data,
  loading,
}: Readonly<MilestoneTicketsPanelProps>): ReactElement {
  if (loading && data === undefined) {
    return (
      <GlassPanel elevated padding="md">
        <div className="font-mono text-[11px] text-[var(--cad-ink-2)]">
          LOADING GITHUB MILESTONES & ISSUES…
        </div>
      </GlassPanel>
    )
  }

  if (data === undefined) {
    return <Fragment />
  }

  const isTrackerAvailable = data.availability.status === 'available'
  const unavailableReason =
    data.availability.status === 'unavailable' ? data.availability.reason : undefined

  return (
    <div id="milestone-tickets" className="space-y-3">
      <GlassPanel elevated padding="md">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
          <StatusSignal
            label={
              isTrackerAvailable ? 'GITHUB ISSUE TRACKER · CONNECTED' : 'GITHUB · NOT CONNECTED'
            }
            tone={isTrackerAvailable ? 'teal' : 'amber'}
          />{' '}
          <span>
            {countedLabel(data.milestones.length, 'milestone', 'milestones')}
            {isTrackerAvailable
              ? ` · ${countedLabel(data.changeRequests.length, 'PR', 'PRs')}`
              : null}
          </span>
        </div>
      </GlassPanel>

      {unavailableReason === undefined ? (
        <Fragment />
      ) : (
        <ErrorNotice
          severity="warning"
          title="Can’t connect to GitHub"
          message={unavailableReason}
        />
      )}

      {data.milestones.length === 0 && data.unassignedTickets.length === 0 ? (
        <EmptyState
          title="No tickets yet"
          description="An agent creates them after you approve the delivery plan."
        />
      ) : null}

      {data.milestones.map((group) => (
        <DataTable
          key={group.code}
          headerLeft={`${group.code} · ${group.title}`}
          headerRight={
            isTrackerAvailable ? renderMergedCount(group) : `Tickets: ${String(group.totalCount)}`
          }
          rows={buildMilestoneRows(group)}
        />
      ))}

      {data.unassignedTickets.length === 0 ? (
        <Fragment />
      ) : (
        <DataTable
          headerLeft="Tickets without a milestone"
          headerRight={countedLabel(data.unassignedTickets.length, 'issue', 'issues')}
          rows={buildUnassignedRows(data.unassignedTickets)}
        />
      )}
    </div>
  )
}
