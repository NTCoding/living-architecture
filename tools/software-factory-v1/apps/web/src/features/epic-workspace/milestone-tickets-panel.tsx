import type {
  ChangeRequest,
  MilestoneTicketGroup,
  MilestoneTicketItem,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { ExternalLink } from 'lucide-react'
import type { ReactElement } from 'react'
import { Link } from 'react-router-dom'
import {
  counted,
  DataTable,
  EmptyState,
  ErrorNotice,
  LoadingState,
  StatusSignal,
  type DataTableRow,
  type StatusSignalProps,
} from '../../design-system/primitives'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'

const LINK_CLASSES = 'font-medium text-[var(--cad-blue-ink)] hover:underline'

const DELIVERABLE_COLUMNS = [
  { id: 'deliverable', label: 'Deliverable', width: '36%' },
  { id: 'ticket', label: 'Ticket', width: '17%' },
  { id: 'pullRequest', label: 'Pull request', width: '25%' },
  { id: 'work', label: 'Work', width: '22%' },
]

const TICKET_COLUMNS = [
  { id: 'title', label: 'Title' },
  { id: 'ticket', label: 'Ticket' },
]

/** @riviere-role ui-component */
export interface MilestoneTicketsPanelProps {
  readonly data: FactoryMilestoneTicketsData | undefined
  readonly loading: boolean
  /** False until the person has approved the tickets, because nobody can start one before that. */
  readonly canImplement: boolean
}

function pullRequestSignal(pullRequest: ChangeRequest): StatusSignalProps {
  switch (pullRequest.state) {
    case 'merged':
      return { label: 'Merged', tone: 'teal' }
    case 'closed':
      return { label: 'Closed', tone: 'neutral' }
    case 'open':
      return openPullRequestSignal(pullRequest)
  }
}

/** An approval by the AI reviewers means that the person is next. */
function openPullRequestSignal(pullRequest: ChangeRequest): StatusSignalProps {
  switch (pullRequest.reviewDecision) {
    case 'approved':
      return { label: 'Ready for your review', tone: 'amber' }
    case 'changes-requested':
      return { label: 'Changes requested', tone: 'crimson' }
    case 'review-required':
      return { label: 'Needs a review', tone: 'amber' }
    case undefined:
      return { label: 'Open', tone: 'cobalt' }
  }
}

function GitHubReference({
  number,
  url,
  signal,
}: Readonly<{
  readonly number: number
  readonly url: string
  readonly signal: StatusSignalProps
}>): ReactElement {
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className={`inline-flex items-center gap-1 ${LINK_CLASSES}`}
      >
        #{number}
        <ExternalLink size={14} aria-hidden="true" />
      </a>
      <StatusSignal {...signal} />
    </span>
  )
}

function TicketReference({ ticket }: Readonly<{ readonly ticket: TrackedTicket }>): ReactElement {
  return (
    <GitHubReference
      number={ticket.number}
      url={ticket.url}
      signal={
        ticket.state === 'closed'
          ? { label: 'Closed', tone: 'teal' }
          : { label: 'Open', tone: 'cobalt' }
      }
    />
  )
}

function ticketCell(item: MilestoneTicketItem): ReactElement {
  if (item.ticket !== undefined) {
    return <TicketReference ticket={item.ticket} />
  }
  return (
    <span className="text-[var(--cad-ink-2)]">
      {item.ticketNumber === undefined ? 'Not created yet' : `#${String(item.ticketNumber)}`}
    </span>
  )
}

function pullRequestCell(changeRequests: readonly ChangeRequest[]): ReactElement {
  if (changeRequests.length === 0) {
    return <span className="text-[var(--cad-ink-2)]">None yet</span>
  }
  return (
    <span className="flex flex-col gap-1.5">
      {changeRequests.map((pullRequest) => (
        <GitHubReference
          key={pullRequest.number}
          number={pullRequest.number}
          url={pullRequest.url}
          signal={pullRequestSignal(pullRequest)}
        />
      ))}
    </span>
  )
}

function workCell(item: MilestoneTicketItem): ReactElement {
  if (item.ticket?.state !== 'open') {
    return <span className="text-[var(--cad-ink-2)]">–</span>
  }
  return (
    <Link
      to={`/in-progress?issue=${String(item.ticket.number)}`}
      className={`whitespace-nowrap ${LINK_CLASSES}`}
    >
      {item.changeRequests.length === 0 ? 'Implement' : 'See the progress'}
    </Link>
  )
}

function milestoneRows(group: MilestoneTicketGroup): readonly DataTableRow[] {
  return group.deliverables.map((item) => ({
    key: `${group.code}-${item.code}`,
    cells: {
      deliverable: `${item.code}: ${item.title}`,
      ticket: ticketCell(item),
      pullRequest: pullRequestCell(item.changeRequests),
      work: workCell(item),
    },
  }))
}

/** @riviere-role ui-component */
export function hasTickets(milestones: FactoryMilestoneTicketsData | undefined): boolean {
  const deliverables = milestones?.milestones.flatMap((milestone) => milestone.deliverables) ?? []
  return deliverables.some((deliverable) => deliverable.ticketNumber !== undefined)
}

/** @riviere-role ui-component */
export function MilestoneTicketsPanel({
  data,
  loading,
  canImplement,
}: Readonly<MilestoneTicketsPanelProps>): ReactElement | null {
  if (data === undefined) {
    return loading ? <LoadingState label="Loading the tickets" /> : null
  }
  const canReadTickets = data.availability.status !== 'unavailable'
  return (
    <div className="space-y-4">
      {data.availability.status === 'unavailable' ? (
        <ErrorNotice
          severity="warning"
          title="The factory can’t read GitHub"
          message={data.availability.reason}
        />
      ) : null}
      {data.milestones.length === 0 && data.unassignedTickets.length === 0 ? (
        <EmptyState
          title="No tickets yet"
          description="The tickets come from the milestones in the delivery plan."
        />
      ) : null}
      {data.milestones.map((group) => (
        <DataTable
          key={group.code}
          title={`${group.code}: ${group.title}`}
          note={
            canReadTickets
              ? `${String(group.mergedCount)} of ${String(group.totalCount)} merged`
              : counted(group.totalCount, 'ticket')
          }
          columns={
            canImplement
              ? DELIVERABLE_COLUMNS
              : DELIVERABLE_COLUMNS.filter((column) => column.id !== 'work')
          }
          rows={milestoneRows(group)}
        />
      ))}
      {data.unassignedTickets.length === 0 ? null : (
        <DataTable
          title="Tickets without a milestone"
          columns={TICKET_COLUMNS}
          rows={data.unassignedTickets.map((ticket) => ({
            key: `ticket-${String(ticket.number)}`,
            cells: { title: ticket.title, ticket: <TicketReference ticket={ticket} /> },
          }))}
        />
      )}
    </div>
  )
}
