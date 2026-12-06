import { readFileSync } from 'node:fs'
import { z } from 'zod'

const agentPresenceRecordSchema = z.object({ lastSeenAt: z.iso.datetime() })

function recordAt(presenceFilePath: string): unknown {
  try {
    return JSON.parse(readFileSync(presenceFilePath, 'utf8'))
  } catch {
    return undefined
  }
}

/**
 * The last moment the agent bridge looked for work, or null when it never has. The record is written
 * by another process, so a record that is not there yet, and one caught halfway through being
 * written, both say nothing about an agent. The bridge writes again within five seconds.
 * @riviere-role external-client-service
 */
export function readAgentLastSeenAt(presenceFilePath: string): string | null {
  const parsed = agentPresenceRecordSchema.safeParse(recordAt(presenceFilePath))
  if (!parsed.success) {
    return null
  }
  return parsed.data.lastSeenAt
}
