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
    return 'UNLINKED'
  }
  return 'PENDING'
}

function renderPullRequestBadges(changeRequests: readonly ChangeRequest[]): ReactElement {
  if (changeRequests.length === 0) {
    return (
      <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">—</span>
    )
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {changeRequests.map((pr) => {
        const tone: SignalTone =
          pr.state === 'merged' ? 'teal' : resolveReviewTone(pr.reviewDecision)
        const label =
          pr.reviewDecision === undefined
            ? `PR #${String(pr.number)} · ${pr.state.toUpperCase()}`
            : `PR #${String(pr.number)} · ${pr.reviewDecision.toUpperCase()}`
        return (
          <a
            key={pr.number}
            href={pr.url}
            target="_blank"
            rel="noreferrer"
            className="no-underline"
          >
            <StatusSignal label={label} tone={tone} />
          </a>
        )
      })}
    </div>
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
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10.5px] font-semibold text-[var(--cad-blue-ink)]">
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
        </div>
      ),
    }
  })
}

function buildUnassignedRows(tickets: readonly TrackedTicket[]): readonly DataTableRow[] {
  return tickets.map((ticket) => ({
    key: `ticket-${String(ticket.number)}`,
    primary: (
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={ticket.url}
          target="_blank"
          rel="noreferrer"
          className="font-mono text-[11px] font-semibold text-[var(--cad-blue-ink)] no-underline hover:underline"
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
    return (
      <EmptyState
        title="Milestone data unavailable"
        description="Select a planned epic to load delivery milestones and linked GitHub issues."
      />
    )
  }

  const isTrackerAvailable = data.availability.status === 'available'
  const unavailableReason =
    data.availability.status === 'unavailable' ? data.availability.reason : undefined

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
          <StatusSignal
            label={isTrackerAvailable ? 'GITHUB ISSUE TRACKER · CONNECTED' : 'GITHUB · DEGRADED'}
            tone={isTrackerAvailable ? 'teal' : 'amber'}
          />
          <span>
            {String(data.milestones.length)} milestones · {String(data.changeRequests.length)} PRs
          </span>
        </div>
      </div>

      {unavailableReason === undefined ? (
        <Fragment />
      ) : (
        <ErrorNotice
          severity="warning"
          title="GitHub issue tracker degraded"
          message={unavailableReason}
        />
      )}

      {data.milestones.length === 0 ? (
        <EmptyState
          title={
            data.deliveryPlan === 'missing'
              ? 'This epic has no delivery plan yet'
              : 'The delivery plan has no milestones in it'
          }
          description={
            data.deliveryPlan === 'missing'
              ? 'Delivery planning is stage 8 of 10. Until that stage writes the plan there are no milestones to group tickets under, so this tab stays empty.'
              : 'The plan exists but no deliverable is written as a milestone with its own tickets, so there is nothing to group.'
          }
        />
      ) : (
        data.milestones.map((group) => (
          <DataTable
            key={group.code}
            headerLeft={`${group.code} · ${group.title}`}
            headerRight={
              <StatusSignal
                label={`${String(group.mergedCount)}/${String(group.totalCount)} MERGED`}
                tone={
                  group.totalCount > 0 && group.mergedCount === group.totalCount ? 'teal' : 'cobalt'
                }
              />
            }
            rows={buildMilestoneRows(group)}
          />
        ))
      )}

      {data.unassignedTickets.length === 0 ? (
        <Fragment />
      ) : (
        <DataTable
          headerLeft="Linked Issues Outside Delivery Checklist"
          headerRight={`${String(data.unassignedTickets.length)} issues`}
          rows={buildUnassignedRows(data.unassignedTickets)}
        />
      )}
    </div>
  )
}
