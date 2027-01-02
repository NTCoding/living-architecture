import { z } from 'zod'
import { PLANNING_STAGES, type PlanningStage } from './planning-stage'

/** @riviere-role published-language-enumeration */
export const AGENT_REQUEST_JOBS = [
  'stage-moved',
  'answers-sent',
  'comment-raised',
  'agent-notified',
] as const

/** @riviere-role published-language-enumeration-type */
export type AgentRequestJob = (typeof AGENT_REQUEST_JOBS)[number]

const agentRequestSchema = z.object({
  job: z.enum(AGENT_REQUEST_JOBS),
  stage: z.enum(PLANNING_STAGES),
})

const agentRequestsFileSchema = z.object({
  requests: z.array(agentRequestSchema),
})

/** @riviere-role published-language-schema */
export interface AgentRequestSnapshot {
  readonly job: AgentRequestJob
  readonly stage: PlanningStage
}

/** @riviere-role published-language-schema */
export interface AgentRequestsFile {
  readonly requests: readonly AgentRequestSnapshot[]
}

function parseWithSchema<T>(
  schema: z.ZodType<T>,
  value: unknown,
):
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] } {
  const parsed = schema.safeParse(value)
  if (parsed.success) {
    return { success: true, data: parsed.data }
  }
  return {
    success: false,
    issues: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
  }
}

/** @riviere-role published-language-parser */
export function parseAgentRequest(
  value: unknown,
):
  | { readonly success: true; readonly data: AgentRequestSnapshot }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(agentRequestSchema, value)
}

/** @riviere-role published-language-parser */
export function parseAgentRequestsFile(
  value: unknown,
):
  | { readonly success: true; readonly data: AgentRequestsFile }
  | { readonly success: false; readonly issues: readonly string[] } {
  return parseWithSchema(agentRequestsFileSchema, value)
}
