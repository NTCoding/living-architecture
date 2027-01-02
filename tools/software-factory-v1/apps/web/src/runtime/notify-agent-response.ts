import type { AgentRequestSnapshot } from '@software-factory/planning-published-language'
import { parseAgentRequest } from '@software-factory/planning-published-language'
import { z } from 'zod'
import { FactoryHttpError, unwrap } from './factory-http-error'

const notifyAgentSchema = z.object({
  agentRequests: z.array(z.unknown()),
})

/** @riviere-role ui-client */
export function parseNotifyAgentResponse(raw: unknown): readonly AgentRequestSnapshot[] {
  const parsed = notifyAgentSchema.safeParse(raw)
  if (!parsed.success) {
    throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
  }
  return parsed.data.agentRequests.map((request) =>
    unwrap(parseAgentRequest(request), 'agent request'),
  )
}
