/** @riviere-role published-language-enumeration */
export const TICKET_READINESS = ['ready', 'blocked', 'taken'] as const

/** @riviere-role published-language-enumeration-type */
export type TicketReadiness = (typeof TICKET_READINESS)[number]

/**
 * A ticket that has to be finished before another ticket can start.
 * @riviere-role published-language-data-structure
 */
export interface BlockingTicket {
  /** Missing while the deliverable has no issue on GitHub. */
  readonly issueNumber?: number | undefined
  readonly title: string
}

/**
 * An open ticket that the factory has not worked on yet.
 * @riviere-role published-language-data-structure
 */
export interface TicketToBuild {
  readonly issueNumber: number
  readonly title: string
  readonly issueUrl: string
  /** A ticket that belongs to no epic has no slug, no code and no title of an epic. */
  readonly epicSlug?: string | undefined
  readonly epicCode?: string | undefined
  readonly epicTitle?: string | undefined
  readonly readiness: TicketReadiness
  /** The unfinished tickets that have to be finished first. */
  readonly blockedBy: readonly BlockingTicket[]
  /** The people and the pull requests that already work on the ticket. */
  readonly takenBy: readonly string[]
  /** The first ticket to build next. At most one ticket has it. */
  readonly recommended: boolean
}
