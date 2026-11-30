import { z } from 'zod'
import {
  AGENT_REQUEST_JOBS,
  PLANNING_STAGES,
  type AgentRequestJob,
  type PlanningStage,
} from './planning-enums'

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
