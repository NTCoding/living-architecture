import {
  parseChangeRequest,
  parseMilestoneTicketGroup,
  parseTrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { z } from 'zod'
import type { FactoryMilestoneTicketsData } from './factory-client'
import { FactoryHttpError, unwrap } from './factory-http-error'

const ticketAvailabilitySchema = z.union([
  z.object({ status: z.literal('available') }),
  z.object({ status: z.literal('unavailable'), reason: z.string() }),
])

const milestoneTicketsSchema = z.object({
  epicSlug: z.string().min(1),
  deliveryPlan: z.enum(['present', 'missing']),
  availability: ticketAvailabilitySchema,
  milestones: z.array(z.unknown()),
  unassignedTickets: z.array(z.unknown()),
  changeRequests: z.array(z.unknown()),
})

/** @riviere-role ui-client */
export function parseMilestoneTicketsResponse(raw: unknown): FactoryMilestoneTicketsData {
  const parsed = milestoneTicketsSchema.safeParse(raw)
  if (!parsed.success) {
    throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
  }
  return {
    epicSlug: parsed.data.epicSlug,
    deliveryPlan: parsed.data.deliveryPlan,
    availability: parsed.data.availability,
    milestones: parsed.data.milestones.map((group) =>
      unwrap(parseMilestoneTicketGroup(group), 'milestone group'),
    ),
    unassignedTickets: parsed.data.unassignedTickets.map((ticket) =>
      unwrap(parseTrackedTicket(ticket), 'tracked ticket'),
    ),
    changeRequests: parsed.data.changeRequests.map((request) =>
      unwrap(parseChangeRequest(request), 'change request'),
    ),
  }
}
