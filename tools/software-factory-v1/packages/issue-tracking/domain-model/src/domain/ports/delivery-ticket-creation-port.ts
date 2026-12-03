import type {
  DeliveryTicketDraft,
  TrackedTicket,
} from '@software-factory/issue-tracking-published-language'

/**
 * @riviere-role domain-port
 * @riviere-role-justification Opening the tracker issue of one delivery-plan deliverable is an external action the creation command needs, while reading stays on the read-only tracker port.
 */
export interface DeliveryTicketCreationPort {
  createDeliveryTicket(draft: DeliveryTicketDraft): Promise<TrackedTicket>
}
