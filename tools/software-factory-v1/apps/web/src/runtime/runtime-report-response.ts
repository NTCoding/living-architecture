import { z } from 'zod'
import type { FactoryRuntimeReport } from './factory-client'
import { FactoryHttpError } from './factory-http-error'

const runtimeReportSchema = z.object({
  environment: z.enum(['sandbox', 'repository']),
  readOnly: z.boolean(),
  agentMode: z.enum(['connected', 'pi']),
  agentLastSeenAt: z.iso.datetime().nullable(),
})

/** @riviere-role ui-client */
export function parseRuntimeReportResponse(raw: unknown): FactoryRuntimeReport {
  const parsed = runtimeReportSchema.safeParse(raw)
  if (!parsed.success) {
    throw new FactoryHttpError(500, 'invalid-response', parsed.error.message)
  }
  return {
    environment: parsed.data.environment,
    readOnly: parsed.data.readOnly,
    agentMode: parsed.data.agentMode,
    agentLastSeenAt: parsed.data.agentLastSeenAt,
  }
}
