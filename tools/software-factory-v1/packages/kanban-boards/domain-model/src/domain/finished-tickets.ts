import type {
  ChangeRequest,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

/** @riviere-role value-object */
export class FinishedTickets {
  declare private readonly brand: 'FinishedTickets'

  private constructor(private readonly numbers: ReadonlySet<number>) {}

  static fromTracker(
    tickets: readonly TrackedTicket[],
    changeRequests: readonly ChangeRequest[],
  ): FinishedTickets {
    return new FinishedTickets(
      new Set([
        ...tickets.filter((ticket) => ticket.state === 'closed').map((ticket) => ticket.number),
        ...changeRequests
          .filter((changeRequest) => changeRequest.state === 'merged')
          .flatMap((changeRequest) => changeRequest.linkedTicketNumbers),
      ]),
    )
  }

  includes(ticketNumber: number): boolean {
    return this.numbers.has(ticketNumber)
  }

  countAmong(ticketNumbers: readonly number[]): number {
    return ticketNumbers.filter((ticketNumber) => this.includes(ticketNumber)).length
  }
}
