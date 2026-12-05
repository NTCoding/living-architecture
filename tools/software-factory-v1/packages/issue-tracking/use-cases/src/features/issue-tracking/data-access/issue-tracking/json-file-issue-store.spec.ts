import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanonicalIssueFixtures } from './canonical-issue-fixtures'
import {
  ensureJsonIssueTicket,
  readIssueFixturesFile,
  writeIssueFixturesFile,
} from './json-file-issue-store'
import { JsonFileIssueTrackerLoader } from './json-file-issue-tracker-loader'

const temporaryDirectories: string[] = []

function makeTempFile(filename: string): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'sf-issue-store-test-'))
  temporaryDirectories.push(directory)
  return path.join(directory, 'nested', filename)
}

describe('ensureJsonIssueTicket', () => {
  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('appends sequentially numbered tickets readable through the JSON loader', async () => {
    const filePath = makeTempFile('issues.json')
    const seed = createCanonicalIssueFixtures()
    writeIssueFixturesFile(filePath, seed)
    const loader = new JsonFileIssueTrackerLoader(filePath)
    const highestCanonical = Math.max(...seed.tickets.map((ticket) => ticket.number))

    const first = ensureJsonIssueTicket(filePath, {
      title: 'D1.1: Build the store',
      body: 'Deliverable D1.1 of milestone M1.',
      milestoneTitle: 'delivery-ready-epic',
      labels: ['factory'],
      requestedAt: '2026-12-03T10:00:00.000Z',
    })
    const second = ensureJsonIssueTicket(filePath, {
      title: 'D1.2: Wire the adapter',
      body: 'Deliverable D1.2 of milestone M1.',
      milestoneTitle: 'delivery-ready-epic',
      labels: ['factory'],
      requestedAt: '2026-12-03T10:01:00.000Z',
    })

    expect(first).toStrictEqual({
      number: highestCanonical + 1,
      title: 'D1.1: Build the store',
      state: 'open',
      url: `https://github.com/living-architecture/living-architecture/issues/${String(highestCanonical + 1)}`,
      milestoneTitle: 'delivery-ready-epic',
      labels: ['factory'],
      updatedAt: '2026-12-03T10:00:00.000Z',
    })
    expect(second.number).toBe(highestCanonical + 2)
    expect((await loader.loadTicketsByMilestone('delivery-ready-epic')).tickets).toHaveLength(2)
    expect(readIssueFixturesFile(filePath).tickets).toHaveLength(seed.tickets.length + 2)
  })

  it('returns the existing ticket instead of creating a duplicate deliverable issue', () => {
    const filePath = makeTempFile('issues.json')
    const seed = createCanonicalIssueFixtures()
    writeIssueFixturesFile(filePath, seed)
    const draft = {
      title: 'D1.1: Build the store',
      body: 'Deliverable D1.1 of milestone M1.',
      milestoneTitle: 'delivery-ready-epic',
      labels: ['factory'],
      requestedAt: '2026-12-03T10:00:00.000Z',
    }

    const first = ensureJsonIssueTicket(filePath, draft)
    const second = ensureJsonIssueTicket(filePath, draft)

    expect(second).toStrictEqual(first)
    expect(readIssueFixturesFile(filePath).tickets).toHaveLength(seed.tickets.length + 1)
  })
})

describe('readIssueFixturesFile', () => {
  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('rejects malformed JSON in an issue fixtures file', () => {
    const badJsonPath = makeTempFile('bad.json')
    writeIssueFixturesFile(badJsonPath, createCanonicalIssueFixtures())
    writeFileSync(badJsonPath, '{ not valid json', 'utf8')

    expect(() => readIssueFixturesFile(badJsonPath)).toThrow(/Invalid issue fixtures file/u)
  })

  it('rejects an issue fixtures file whose top-level shape is invalid', () => {
    const badShapePath = makeTempFile('shape.json')
    writeIssueFixturesFile(badShapePath, createCanonicalIssueFixtures())
    writeFileSync(badShapePath, JSON.stringify({ tickets: 'not-an-array' }), 'utf8')

    expect(() => readIssueFixturesFile(badShapePath)).toThrow(/Invalid issue fixtures file/u)
  })

  it('rejects an issue fixtures file containing an invalid ticket entry', () => {
    const badTicketPath = makeTempFile('ticket.json')
    writeIssueFixturesFile(badTicketPath, createCanonicalIssueFixtures())
    writeFileSync(badTicketPath, JSON.stringify({ tickets: [{ number: -1 }], changeRequests: [] }))

    expect(() => readIssueFixturesFile(badTicketPath)).toThrow(/ticket:/u)
  })
})
