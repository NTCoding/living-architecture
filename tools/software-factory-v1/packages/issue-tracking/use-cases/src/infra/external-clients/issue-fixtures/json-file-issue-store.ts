import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  parseChangeRequest,
  parseTrackedTicket,
  type ChangeRequest,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { z } from 'zod'
import {
  createCanonicalIssueFixtures,
  type IssueTrackerFixtureSeed,
} from './canonical-issue-fixtures'

const issueFixturesFileSchema = z.object({
  tickets: z.array(z.unknown()),
  changeRequests: z.array(z.unknown()),
})

class InvalidIssueFixturesFileError extends Error {
  constructor(filePath: string, reason: string) {
    super(`Invalid issue fixtures file "${filePath}": ${reason}`)
    this.name = 'InvalidIssueFixturesFileError'
  }
}

type ParsedRecord<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] }

function unwrapRecord<T>(filePath: string, kind: string, parsed: ParsedRecord<T>): T {
  if (!parsed.success) {
    throw new InvalidIssueFixturesFileError(filePath, `${kind}: ${parsed.issues.join('; ')}`)
  }
  return parsed.data
}

function parseRawJson(filePath: string, content: string): unknown {
  try {
    return JSON.parse(content)
  } catch (error) {
    throw new InvalidIssueFixturesFileError(filePath, String(error))
  }
}

/**
 * @riviere-role external-client-service
 * Reads a sandbox JSON issue store, falling back to canonical fixture seeds when absent.
 */
export function readIssueFixturesFile(filePath: string): IssueTrackerFixtureSeed {
  if (!existsSync(filePath)) {
    return createCanonicalIssueFixtures()
  }
  const raw = parseRawJson(filePath, readFileSync(filePath, 'utf8'))
  const envelope = issueFixturesFileSchema.safeParse(raw)
  if (!envelope.success) {
    throw new InvalidIssueFixturesFileError(filePath, envelope.error.message)
  }
  const tickets: readonly TrackedTicket[] = envelope.data.tickets.map((ticket) =>
    unwrapRecord(filePath, 'ticket', parseTrackedTicket(ticket)),
  )
  const changeRequests: readonly ChangeRequest[] = envelope.data.changeRequests.map((request) =>
    unwrapRecord(filePath, 'changeRequest', parseChangeRequest(request)),
  )
  return { tickets, changeRequests }
}

/**
 * @riviere-role external-client-service
 * Writes the sandbox issue tracker seed to a JSON file on disk.
 */
export function writeIssueFixturesFile(filePath: string, seed: IssueTrackerFixtureSeed): void {
  mkdirSync(path.dirname(filePath), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify(seed, null, 2)}\n`, 'utf8')
}
