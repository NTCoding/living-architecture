import { CircleCheck } from 'lucide-react'
import type { ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  counted,
  EmptyState,
  Panel,
  WorkingIndicator,
} from '../../design-system/primitives'
import type { FactoryMilestoneTicketsData } from '../../runtime/factory-client'
import { ConfirmedActionButton } from './confirmed-action-button'
import { NextStepRow } from './next-step-row'
import { PlanOnGitHubOption } from './plan-on-github-option'
import { usePlanOnGitHub } from './use-plan-on-github'

/** @riviere-role ui-component */
export interface EpicCompletionSummaryProps {
  readonly epicSlug: string
  readonly openStageCount: number
  readonly tickets: FactoryMilestoneTicketsData | undefined
  readonly shipped: boolean
  readonly busy: boolean
  readonly onShip: () => void
}

interface MergedTickets {
  readonly merged: number
  readonly total: number
}

/** Undefined while nobody knows which tickets are merged. A ticket can be outside every milestone. */
function mergedTicketsIn(
  tickets: FactoryMilestoneTicketsData | undefined,
): MergedTickets | undefined {
  if (tickets?.availability.status !== 'available') {
    return undefined
  }
  const { milestones, unassignedTickets } = tickets
  return {
    merged:
      milestones.reduce((count, milestone) => count + milestone.mergedCount, 0) +
      unassignedTickets.filter((ticket) => ticket.state === 'closed').length,
    total:
      milestones.reduce((count, milestone) => count + milestone.totalCount, 0) +
      unassignedTickets.length,
  }
}

const SHIPPING =
  'The epic moves to the page Shipped, and its GitHub milestone is closed. The factory can’t undo this.'

const TICKETS_UNKNOWN =
  'The factory can’t read GitHub, so check yourself that every ticket is merged.'

function shippingTextOf(tickets: MergedTickets | undefined): string {
  if (tickets === undefined) {
    return TICKETS_UNKNOWN
  }
  if (tickets.total === 0) {
    return 'This epic has no tickets on GitHub.'
  }
  return tickets.merged === tickets.total
    ? 'Every ticket is merged.'
    : `${String(tickets.merged)} of ${counted(tickets.total, 'ticket')} merged. Do this when all of them are merged.`
}

function openTicketsIn(tickets: MergedTickets | undefined): number {
  return tickets === undefined ? 0 : tickets.total - tickets.merged
}

function consequenceOf(tickets: MergedTickets | undefined): string {
  if (tickets === undefined) {
    return `${TICKETS_UNKNOWN} ${SHIPPING}`
  }
  const open = openTicketsIn(tickets)
  return open === 0
    ? SHIPPING
    : `${counted(open, 'ticket is', 'tickets are')} not merged yet. ${SHIPPING}`
}

/** The three things that are left, with a blue button on the one that comes next. */
function NextSteps({
  epicSlug,
  tickets,
  busy,
  onShip,
}: Readonly<
  Pick<EpicCompletionSummaryProps, 'epicSlug' | 'tickets' | 'busy' | 'onShip'>
>): ReactElement {
  const navigate = useNavigate()
  const planOnGitHub = usePlanOnGitHub(epicSlug)
  const mergedTickets = mergedTicketsIn(tickets)
  const openTicketCount = openTicketsIn(mergedTickets)
  const canShip = mergedTickets !== undefined && mergedTickets.total > 0 && openTicketCount === 0
  const planIsReadable = planOnGitHub.plan === undefined || planOnGitHub.plan.status === 'on-main'
  return (
    <ul className="m-0 list-none p-0">
      <PlanOnGitHubOption {...planOnGitHub} />
      <NextStepRow
        title="Implement the tickets"
        text="Start a ticket, and the agents write its plan, its code and its pull request."
        action={
          <Button
            variant={planIsReadable && !canShip ? 'primary' : 'secondary'}
            onClick={() => {
              void navigate(`/in-progress?epic=${encodeURIComponent(epicSlug)}`)
            }}
          >
            Open the tickets
          </Button>
        }
      />
      <NextStepRow
        title="Mark the epic as shipped"
        text={
          tickets === undefined ? (
            <WorkingIndicator label="Checking which tickets are merged" />
          ) : (
            shippingTextOf(mergedTickets)
          )
        }
        action={
          <ConfirmedActionButton
            label="Mark as shipped"
            question="Mark this epic as shipped?"
            consequence={consequenceOf(mergedTickets)}
            confirmLabel={openTicketCount === 0 ? 'Mark as shipped' : 'Mark as shipped anyway'}
            confirmVariant={openTicketCount === 0 ? 'primary' : 'danger'}
            variant={planIsReadable && canShip ? 'primary' : 'secondary'}
            busy={busy || tickets === undefined}
            onConfirm={onShip}
          />
        }
      />
    </ul>
  )
}

/** @riviere-role ui-component */
export function EpicCompletionSummary({
  epicSlug,
  openStageCount,
  tickets,
  shipped,
  busy,
  onShip,
}: Readonly<EpicCompletionSummaryProps>): ReactElement {
  if (openStageCount > 0) {
    return (
      <EmptyState
        title="Planning is not complete yet"
        description={`${counted(openStageCount, 'stage is', 'stages are')} still open. You can start the tickets when every stage is approved.`}
      />
    )
  }
  return (
    <Panel padding="none">
      <section aria-label="Planning is complete">
        <h2 className="flex items-center gap-3 px-6 py-5 font-head text-section font-bold text-[var(--cad-ink)]">
          <CircleCheck aria-hidden="true" size={24} className="text-[var(--cad-teal-ink)]" />
          {shipped ? 'This epic is shipped' : 'Planning is complete'}
        </h2>
        {shipped ? (
          <p className="border-t border-[var(--cad-line)] px-6 py-5 text-body text-[var(--cad-ink)]">
            Its documents stay here. Choose a stage to read one.
          </p>
        ) : (
          <NextSteps epicSlug={epicSlug} tickets={tickets} busy={busy} onShip={onShip} />
        )}
      </section>
    </Panel>
  )
}
