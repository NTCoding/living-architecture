import { z } from 'zod'
import { MastraRowParseError } from './mastra-sqlite-error'

const MASTRA_SPAN_TYPES = ['workflow_run', 'workflow_step', 'agent_run', 'tool_call'] as const

/** @riviere-role external-client-model */
export type MastraSpanType = (typeof MASTRA_SPAN_TYPES)[number]

/** @riviere-role external-client-model */
export type MastraMessageRole = 'system' | 'user' | 'assistant' | 'tool'

/** @riviere-role external-client-model */
export interface MastraWorkflowRunRecord {
  readonly runId: string
  readonly workflowName: string
  readonly startedAt: string
  readonly endedAt: string | null
  readonly updatedAt: string
}

/** @riviere-role external-client-model */
export interface MastraSpanRecord {
  readonly spanId: string
  readonly spanType: MastraSpanType
  readonly name: string
  readonly startedAt: string
  readonly endedAt: string | null
  readonly threadId: string | null
  readonly errorPreview: string | null
}

/** @riviere-role external-client-model */
export interface MastraAgentTokensRecord {
  readonly agentRunName: string
  readonly tokensUsed: number
}

/** @riviere-role external-client-model */
export interface MastraMessageRecord {
  readonly messageId: string
  readonly threadId: string
  readonly role: MastraMessageRole
  readonly contentType: string
  readonly content: string
  readonly createdAt: string
}

/** @riviere-role external-client-model */
export interface MastraSpanWindow {
  readonly from: string
  readonly to: string
}

const workflowRunRowSchema = z.object({
  runId: z.string().min(1),
  workflowName: z.string().min(1),
  startedAt: z.string().min(1),
  endedAt: z.string().min(1).nullable(),
  updatedAt: z.string().min(1),
})

const spanRowSchema = z.object({
  spanId: z.string().min(1),
  spanType: z.enum(MASTRA_SPAN_TYPES),
  name: z.string().min(1),
  startedAt: z.string().min(1),
  endedAt: z.string().min(1).nullable(),
  threadId: z.string().min(1).nullable(),
  errorPreview: z.string().min(1).nullable(),
})

const agentTokensRowSchema = z.object({
  agentRunName: z.string().min(1),
  tokensUsed: z.number().int().nonnegative(),
})

const messageRowSchema = z.object({
  messageId: z.string().min(1),
  threadId: z.string().min(1),
  role: z.enum(['system', 'user', 'assistant', 'tool']),
  contentType: z.string(),
  content: z.string(),
  createdAt: z.string().min(1),
})

const threadIdRowSchema = z.object({
  threadId: z.string().min(1),
})

function parseRows<T>(
  schema: z.ZodType<T>,
  operation: string,
  rows: readonly unknown[],
): readonly T[] {
  return rows.map((row) => {
    const parsed = schema.safeParse(row)
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ')
      throw new MastraRowParseError(operation, issues)
    }
    return parsed.data
  })
}

/** @riviere-role external-client-service */
export function parseMastraWorkflowRuns(
  rows: readonly unknown[],
): readonly MastraWorkflowRunRecord[] {
  return parseRows(workflowRunRowSchema, 'mastra_workflow_snapshot', rows)
}

/** @riviere-role external-client-service */
export function parseMastraSpans(rows: readonly unknown[]): readonly MastraSpanRecord[] {
  return parseRows(spanRowSchema, 'mastra_ai_spans', rows)
}

/** @riviere-role external-client-service */
export function parseMastraAgentTokens(
  rows: readonly unknown[],
): readonly MastraAgentTokensRecord[] {
  return parseRows(agentTokensRowSchema, 'mastra_ai_spans agent tokens', rows)
}

/** @riviere-role external-client-service */
export function parseMastraMessages(rows: readonly unknown[]): readonly MastraMessageRecord[] {
  return parseRows(messageRowSchema, 'mastra_messages', rows)
}

/** @riviere-role external-client-service */
export function parseMastraThreadIds(rows: readonly unknown[]): readonly string[] {
  return parseRows(threadIdRowSchema, 'mastra_ai_spans thread ids', rows).map((row) => row.threadId)
}

const spanLabelPattern = /^[^:]+: '(?<label>[^']+)'$/

const messagePartsSchema = z.object({
  parts: z.array(z.object({ type: z.string(), text: z.string().optional() })),
})

/** @riviere-role external-client-service */
export function parseMastraSpanLabel(spanName: string): string {
  const label = spanLabelPattern.exec(spanName)?.groups?.['label']
  if (label === undefined) {
    return spanName
  }
  return label
}

/** @riviere-role external-client-service */
export function parseMastraMessageText(record: MastraMessageRecord): string {
  if (record.contentType !== 'v2') {
    return record.content
  }
  const parsed = parseMessageParts(record.content)
  if (parsed === null) {
    return record.content
  }
  return parsed.parts.map(renderMessagePart).join('\n\n')
}

type MessageParts = z.infer<typeof messagePartsSchema>

type MessagePart = MessageParts['parts'][number]

function parseMessageParts(content: string): MessageParts | null {
  const decoded = decodeJson(content)
  if (decoded === undefined) {
    return null
  }
  const parsed = messagePartsSchema.safeParse(decoded)
  if (!parsed.success) {
    return null
  }
  return parsed.data
}

function decodeJson(content: string): unknown {
  try {
    return JSON.parse(content)
  } catch {
    return undefined
  }
}

function renderMessagePart(part: MessagePart): string {
  if (part.text === undefined) {
    return `[${part.type}]`
  }
  return part.text
}
