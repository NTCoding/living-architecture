import { z } from 'zod'
import { readFilesystemTextFile } from '../../../../infra/external-clients/node-fs/node-fs-client'
import type { AgentLastSeenQueryModel } from '../../queries/get-agent-last-seen'

const agentLastSeenRecordSchema = z.object({ lastSeenAt: z.iso.datetime() })

function parseRecord(content: string): unknown {
  try {
    return JSON.parse(content)
  } catch {
    return undefined
  }
}

/**
 * The last moment the agent bridge looked for work, or null when it never has. The bridge is another
 * process, so its record can be missing or caught halfway through being written. Neither says
 * anything about an agent, and the bridge writes the record again within five seconds.
 *
 * @riviere-role query-model-loader
 */
export class AgentLastSeenLoader {
  async load(recordFilePath: string): Promise<AgentLastSeenQueryModel> {
    const content = await readFilesystemTextFile(recordFilePath)
    if (content === null) {
      return { lastSeenAt: null }
    }
    const record = agentLastSeenRecordSchema.safeParse(parseRecord(content))
    return { lastSeenAt: record.success ? record.data.lastSeenAt : null }
  }
}
