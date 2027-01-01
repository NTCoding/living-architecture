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
  parts: z.array(z.object({ type: z.string(), text: z.string().optional() })),
})

/** @riviere-role external-client-service */
export function parseMastraMessages(rows: readonly unknown[]): readonly MastraMessageRecord[] {
  return parseMastraRows(messageRowSchema, 'mastra_messages', rows)
}

/**
 * What a message says in words. The tool calls and the thoughts in a message have no words for a
 * person, so a message with nothing else has an empty text.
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
  return parsed.parts
    .flatMap((part) => (part.text === undefined ? [] : [part.text.trim()]))
    .filter((text) => text !== '')
    .join('\n\n')
}

type MessageParts = z.infer<typeof messagePartsSchema>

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
