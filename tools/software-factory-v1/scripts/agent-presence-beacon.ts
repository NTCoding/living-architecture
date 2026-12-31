import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const AGENT_PRESENCE_DIRECTORY = '.factory'
const AGENT_PRESENCE_FILE_NAME = 'agent-presence.json'
const PRESENCE_WRITE_INTERVAL_MS = 5000

/**
 * The clock the presence record is written by, so a spec can say when the bridge last looked instead
 * of waiting five seconds for it.
 * @riviere-role main
 */
export interface AgentPresenceClock {
  readonly nowMs: () => number
}

/**
 * How the bridge tells the page it is attached. The bridge runs exactly while it waits for work, and
 * it ends when it prints a prompt, so the page reads the last moment it looked and never a statement
 * that an agent is still there.
 * @riviere-role main
 */
export interface AgentPresenceBeacon {
  readonly recordSeen: () => void
}

/**
 * Where the bridge keeps the record of its last look: beside the telemetry database, under the
 * working directory the run was started in. It never goes in the planning directory, because a file
 * written there every second wakes the watcher and refetches every board once a second.
 * @riviere-role main
 */
export function presenceFilePathIn(workingDirectory: string): string {
  return path.join(workingDirectory, AGENT_PRESENCE_DIRECTORY, AGENT_PRESENCE_FILE_NAME)
}

/**
 * The record of a look, written at most once every five seconds however often the bridge looks, so
 * the watcher that watches the working directory is not woken for nothing.
 * @riviere-role main
 */
export function agentPresenceBeaconIn(
  presenceFilePath: string,
  clock: AgentPresenceClock,
): AgentPresenceBeacon {
  const writtenAt = { ms: Number.NEGATIVE_INFINITY }
  return {
    recordSeen: () => {
      const nowMs = clock.nowMs()
      if (nowMs - writtenAt.ms < PRESENCE_WRITE_INTERVAL_MS) {
        return
      }
      writtenAt.ms = nowMs
      mkdirSync(path.dirname(presenceFilePath), { recursive: true })
      writeFileSync(presenceFilePath, JSON.stringify({ lastSeenAt: new Date(nowMs).toISOString() }))
    },
  }
}
