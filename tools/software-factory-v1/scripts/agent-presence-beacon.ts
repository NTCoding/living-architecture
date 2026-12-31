import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { agentPresenceFilePathOf } from '@software-factory/planning-use-cases/node'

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
  readonly recordSeen: (artifactsDirectory: string) => void
}

/**
 * The record of a look, written at most once every five seconds however often the bridge looks, so
 * the watcher that watches the working directory is not woken for nothing.
 * @riviere-role main
 */
export function agentPresenceBeaconIn(
  workingDirectory: string,
  clock: AgentPresenceClock,
): AgentPresenceBeacon {
  const writtenAt = { ms: Number.NEGATIVE_INFINITY }
  return {
    recordSeen: (artifactsDirectory) => {
      const nowMs = clock.nowMs()
      if (nowMs - writtenAt.ms < PRESENCE_WRITE_INTERVAL_MS) {
        return
      }
      writtenAt.ms = nowMs
      const presenceFilePath = agentPresenceFilePathOf({ workingDirectory, artifactsDirectory })
      mkdirSync(path.dirname(presenceFilePath), { recursive: true })
      writeFileSync(presenceFilePath, JSON.stringify({ lastSeenAt: new Date(nowMs).toISOString() }))
    },
  }
}
