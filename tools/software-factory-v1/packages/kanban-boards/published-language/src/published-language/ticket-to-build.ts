/** @riviere-role published-language-enumeration */
export const TICKET_READINESS = ['ready', 'blocked', 'taken'] as const

/** @riviere-role published-language-enumeration-type */
export type TicketReadiness = (typeof TICKET_READINESS)[number]

/**
 * An open ticket that the factory has not worked on yet.
 * @riviere-role published-language-data-structure
 */
export interface TicketToBuild {
  readonly issueNumber: number
  readonly title: string
  readonly issueUrl: string
  readonly epicSlug?: string | undefined
  readonly deliverableCode?: string | undefined
  /** What kind of ticket it is when it belongs to no epic, such as "bug". */
  readonly kind?: string | undefined
  readonly readiness: TicketReadiness
  /** The codes of the deliverables that have to be finished first. */
  readonly waitsFor: readonly string[]
  /** The people and the pull requests that already work on the ticket. */
  readonly takenBy: readonly string[]
  /** The first ticket to build next. At most one ticket has it. */
  readonly recommended: boolean
}
