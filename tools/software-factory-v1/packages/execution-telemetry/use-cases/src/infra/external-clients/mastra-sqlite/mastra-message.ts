import { z } from 'zod'
import { parseMastraRows } from './mastra-rows'

/** @riviere-role external-client-model */
export type MastraMessageRole = 'system' | 'user' | 'assistant' | 'tool'

/** @riviere-role external-client-model */
export interface MastraMessageRecord {
  readonly messageId: string
  readonly threadId: string
  readonly role: MastraMessageRole
  readonly contentType: string
  readonly content: string
  readonly createdAt: string
}

const messageRowSchema = z.object({
  messageId: z.string().min(1),
  threadId: z.string().min(1),
  role: z.enum(['system', 'user', 'assistant', 'tool']),
  contentType: z.string(),
  content: z.string(),
  createdAt: z.string().min(1),
})

const messagePartsSchema = z.object({
  parts: z.array(
    z.object({
      text: z.string().optional(),
      reasoning: z.string().optional(),
      error: z.object({ message: z.string() }).optional(),
    }),
  ),
})

/** @riviere-role external-client-service */
export function parseMastraMessages(rows: readonly unknown[]): readonly MastraMessageRecord[] {
  return parseMastraRows(messageRowSchema, 'mastra_messages', rows)
}

/**
 * What was written, what the model thought and why it failed. A tool call has no words of its own,
 * so a message with nothing but tool calls is empty.
 * @riviere-role external-client-service
 */
export function parseMastraMessageText(record: MastraMessageRecord): string {
  if (record.contentType !== 'v2') {
    return record.content
  }
  const parsed = parseMessageParts(record.content)
  if (parsed === null) {
    return record.content
  }
  return parsed.parts.flatMap(wordsOfPart).join('\n\n')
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

function wordsOfPart({ text, reasoning, error }: MessagePart): readonly string[] {
  return [text, reasoning, error?.message].filter(
    (words): words is string => words !== undefined && words.trim() !== '',
  )
}
