import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type {
  BlockingTicket,
  TicketReadiness,
  TicketToBuild,
} from '@software-factory/kanban-boards-published-language'
import { FinishedTickets } from './finished-tickets'

/** The tickets outside every epic that the factory builds, by label, in the order to build them. */
const KINDS_OUTSIDE_EPICS = ['bug', 'tech improvement', 'idea'] as const

const ORDER_BY_READINESS: Readonly<Record<TicketReadiness, number>> = {
  ready: 0,
  blocked: 1,
  taken: 2,
}

interface PlannedDeliverable {
  readonly code: string
  readonly title: string
  readonly issueNumber?: number | undefined
  readonly dependsOn: readonly string[]
}

interface EpicDeliveryPlan {
  readonly epicSlug: string
  readonly epicCode: string
  readonly epicTitle: string
  readonly issueNumbers: readonly number[]
  readonly deliverables: readonly PlannedDeliverable[]
}

interface TicketSources {
  /** The plans of the epics that are ready to build, with the epic to build first at the start. */
  readonly deliveryPlans: readonly EpicDeliveryPlan[]
  readonly openTickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
  readonly runs: readonly ExecutionRunSummary[]
}

type PlannedPlace = Pick<TicketToBuild, 'epicSlug' | 'epicCode' | 'epicTitle' | 'blockedBy'>

type NumberedPlace = PlannedPlace & { readonly issueNumber: number }

/**
 * The open tickets that the factory has not worked on yet, with the ticket to build next first.
 * @riviere-role value-object
 */
export class TicketsToBuild {
  declare private readonly brand: 'TicketsToBuild'

  private constructor(private readonly tickets: readonly TicketToBuild[]) {}

  static fromSources(sources: TicketSources): TicketsToBuild {
    const { openTickets, changeRequests } = sources
    const finished = FinishedTickets.fromTracker([], changeRequests)
    const tickets = [...plannedPlaces(sources), ...placesOutsideEpics(openTickets)]
      .flatMap(({ issueNumber, ...place }) =>
        openTickets
          .filter((ticket) => ticket.number === issueNumber && !finished.includes(issueNumber))
          .map((ticket) => toTicketToBuild(ticket, place, changeRequests)),
      )
      .filter((ticket) => !sources.runs.some((run) => run.issueNumber === ticket.issueNumber))
      .toSorted(
        (first, second) =>
          ORDER_BY_READINESS[first.readiness] - ORDER_BY_READINESS[second.readiness],
      )
    return new TicketsToBuild(
      tickets.map((ticket, position) => ({
        ...ticket,
        recommended: position === 0 && ticket.readiness === 'ready',
      })),
    )
  }

  toSnapshot(): readonly TicketToBuild[] {
    return this.tickets
  }
}

function plannedPlaces(sources: TicketSources): readonly NumberedPlace[] {
  return sources.deliveryPlans.flatMap((plan) => {
    const { epicSlug, epicCode, epicTitle } = plan
    const unfinished = unfinishedDeliverables(plan, sources)
    const deliverables = plan.deliverables.flatMap(({ issueNumber, dependsOn }) =>
      issueNumber === undefined
        ? []
        : [
            {
              issueNumber,
              epicSlug,
              epicCode,
              epicTitle,
              blockedBy: dependsOn.flatMap((code) => unfinished.get(code) ?? []),
            },
          ],
    )
    const outsideThePlan = plan.issueNumbers
      .filter((number) => !deliverables.some(({ issueNumber }) => issueNumber === number))
      .map((issueNumber) => ({ issueNumber, epicSlug, epicCode, epicTitle, blockedBy: [] }))
    return [...deliverables, ...outsideThePlan]
  })
}

/** What each unfinished deliverable of a plan blocks other tickets with, by its code. */
function unfinishedDeliverables(
  plan: EpicDeliveryPlan,
  { openTickets, changeRequests }: TicketSources,
): ReadonlyMap<string, BlockingTicket> {
  const merged = FinishedTickets.fromTracker([], changeRequests)
  return new Map(
    plan.deliverables.flatMap(({ code, title, issueNumber }): [string, BlockingTicket][] =>
      issueNumber === undefined
        ? [[code, { title }]]
        : openTickets
            .filter((ticket) => ticket.number === issueNumber && !merged.includes(issueNumber))
            .map((ticket) => [code, { issueNumber, title: ticket.title }]),
    ),
  )
}

function placesOutsideEpics(openTickets: readonly TrackedTicket[]): readonly NumberedPlace[] {
  const placed = openTickets
    .filter((ticket) => ticket.milestoneTitle === undefined)
    .map((ticket) => ({
      issueNumber: ticket.number,
      kind: KINDS_OUTSIDE_EPICS.find((kind) => ticket.labels.includes(kind)),
    }))
  return KINDS_OUTSIDE_EPICS.flatMap((kind) =>
    placed
      .filter((place) => place.kind === kind)
      .map(({ issueNumber }) => ({ issueNumber, blockedBy: [] })),
  )
}

function toTicketToBuild(
  ticket: TrackedTicket,
  place: PlannedPlace,
  changeRequests: readonly ChangeRequest[],
): TicketToBuild {
  const takenBy = [
    ...ticket.assignees,
    ...changeRequests
      .filter(
        (changeRequest) =>
          changeRequest.state === 'open' &&
          changeRequest.linkedTicketNumbers.includes(ticket.number),
      )
      .map((changeRequest) => `PR #${String(changeRequest.number)}`),
  ]
  return {
    issueNumber: ticket.number,
    title: ticket.title,
    issueUrl: ticket.url,
    ...place,
    readiness: readinessOf(takenBy, place.blockedBy),
    takenBy,
    recommended: false,
  }
}

function readinessOf(
  takenBy: readonly string[],
  blockedBy: readonly BlockingTicket[],
): TicketReadiness {
  if (takenBy.length > 0) {
    return 'taken'
  }
  return blockedBy.length > 0 ? 'blocked' : 'ready'
}
