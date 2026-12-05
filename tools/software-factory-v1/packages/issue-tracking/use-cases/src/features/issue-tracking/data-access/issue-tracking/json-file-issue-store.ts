import {
  parseChangeRequest,
  parseTrackedTicket,
  type ChangeRequest,
  type DeliveryTicketDraft,
  type TrackedTicket,
} from '@software-factory/issue-tracking-published-language'
import { z } from 'zod'
import {
  readOptionalJsonFile,
  writeJsonFile,
} from '../../../../infra/external-clients/node-fs/json-file-client'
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

function readRawIssueStore(filePath: string): unknown {
  try {
    return readOptionalJsonFile(filePath)
  } catch (error) {
    throw new InvalidIssueFixturesFileError(filePath, String(error))
  }
}

/**
 * @riviere-role data-access-storage
 * Reads a sandbox JSON issue store, falling back to canonical fixture seeds when absent.
 */
export function readIssueFixturesFile(filePath: string): IssueTrackerFixtureSeed {
  const raw = readRawIssueStore(filePath)
  if (raw === null) {
    return createCanonicalIssueFixtures()
  }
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
 * @riviere-role data-access-storage
 * Writes the sandbox issue tracker seed to a JSON file on disk.
 */
export function writeIssueFixturesFile(filePath: string, seed: IssueTrackerFixtureSeed): void {
  writeJsonFile(filePath, seed)
}

const SANDBOX_ISSUE_URL_PREFIX = 'https://github.com/living-architecture/living-architecture/issues'

function nextJsonTicketNumber(tickets: readonly TrackedTicket[]): number {
  return Math.max(0, ...tickets.map((ticket) => ticket.number)) + 1
}

/**
 * @riviere-role data-access-storage
 * Ensures one sandbox issue exists in the JSON issue store for the given draft.
 */
export function ensureJsonIssueTicket(filePath: string, draft: DeliveryTicketDraft): TrackedTicket {
  const seed = readIssueFixturesFile(filePath)
  const existing = seed.tickets.find(
    (ticket) => ticket.title === draft.title && ticket.milestoneTitle === draft.milestoneTitle,
  )
  if (existing !== undefined) {
    return existing
  }
  const number = nextJsonTicketNumber(seed.tickets)
  const ticket: TrackedTicket = {
    number,
    title: draft.title,
    state: 'open',
    url: `${SANDBOX_ISSUE_URL_PREFIX}/${String(number)}`,
    milestoneTitle: draft.milestoneTitle,
    labels: draft.labels,
    updatedAt: draft.requestedAt,
  }
  writeIssueFixturesFile(filePath, {
    tickets: [...seed.tickets, ticket],
    changeRequests: seed.changeRequests,
  })
  return ticket
}
