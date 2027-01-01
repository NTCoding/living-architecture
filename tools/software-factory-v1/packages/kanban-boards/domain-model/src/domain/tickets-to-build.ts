import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import type {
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

interface EpicDeliveryPlan {
  readonly epicSlug: string
  readonly issueNumbers: readonly number[]
  readonly deliverables: readonly {
    readonly code: string
    readonly issueNumber?: number | undefined
    readonly dependsOn: readonly string[]
  }[]
}

interface TicketSources {
  /** The plans of the epics that are ready to build, with the epic to build first at the start. */
  readonly deliveryPlans: readonly EpicDeliveryPlan[]
  readonly openTickets: readonly TrackedTicket[]
  readonly changeRequests: readonly ChangeRequest[]
  readonly runs: readonly ExecutionRunSummary[]
}

type PlannedPlace = Pick<TicketToBuild, 'epicSlug' | 'deliverableCode' | 'kind' | 'waitsFor'>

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

function plannedPlaces(
  sources: TicketSources,
): readonly (PlannedPlace & { readonly issueNumber: number })[] {
  const openNumbers = new Set(sources.openTickets.map((ticket) => ticket.number))
  const merged = FinishedTickets.fromTracker([], sources.changeRequests)
  return sources.deliveryPlans.flatMap((plan) => {
    const unfinished = plan.deliverables.filter(
      ({ issueNumber }) =>
        issueNumber === undefined ||
        (openNumbers.has(issueNumber) && !merged.includes(issueNumber)),
    )
    const deliverables = plan.deliverables.flatMap(({ code, issueNumber, dependsOn }) =>
      issueNumber === undefined
        ? []
        : [
            {
              issueNumber,
              epicSlug: plan.epicSlug,
              deliverableCode: code,
              waitsFor: unfinished
                .filter((earlier) => dependsOn.includes(earlier.code))
                .map((earlier) =>
                  earlier.issueNumber === undefined
                    ? earlier.code
                    : `#${String(earlier.issueNumber)}`,
                ),
            },
          ],
    )
    const outsideThePlan = plan.issueNumbers
      .filter((number) => !deliverables.some(({ issueNumber }) => issueNumber === number))
      .map((issueNumber) => ({ issueNumber, epicSlug: plan.epicSlug, waitsFor: [] }))
    return [...deliverables, ...outsideThePlan]
  })
}

function placesOutsideEpics(
  openTickets: readonly TrackedTicket[],
): readonly (PlannedPlace & { readonly issueNumber: number })[] {
  const placed = openTickets
    .filter((ticket) => ticket.milestoneTitle === undefined)
    .flatMap((ticket) =>
      KINDS_OUTSIDE_EPICS.filter((kind) => ticket.labels.includes(kind))
        .slice(0, 1)
        .map((kind) => ({ issueNumber: ticket.number, kind, waitsFor: [] })),
    )
  return KINDS_OUTSIDE_EPICS.flatMap((kind) => placed.filter((place) => place.kind === kind))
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
      .map((changeRequest) => `pull request #${String(changeRequest.number)}`),
  ]
  return {
    issueNumber: ticket.number,
    title: ticket.title,
    issueUrl: ticket.url,
    ...place,
    readiness: readinessOf(takenBy, place.waitsFor),
    takenBy,
    recommended: false,
  }
}

function readinessOf(takenBy: readonly string[], waitsFor: readonly string[]): TicketReadiness {
  if (takenBy.length > 0) {
    return 'taken'
  }
  return waitsFor.length > 0 ? 'blocked' : 'ready'
}
