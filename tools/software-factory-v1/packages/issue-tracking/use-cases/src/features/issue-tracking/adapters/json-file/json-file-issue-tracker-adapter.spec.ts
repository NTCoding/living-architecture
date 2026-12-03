import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanonicalIssueFixtures } from '../../../../infra/external-clients/issue-fixtures/canonical-issue-fixtures'
import {
  readIssueFixturesFile,
  writeIssueFixturesFile,
} from '../../../../infra/external-clients/issue-fixtures/json-file-issue-store'
import { JsonFileIssueTrackerAdapter } from './json-file-issue-tracker-adapter'

const temporaryDirectories: string[] = []

function makeTempFile(filename: string): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'sf-issues-test-'))
  temporaryDirectories.push(directory)
  return path.join(directory, 'nested', filename)
}

describe('JsonFileIssueTrackerAdapter and store', () => {
  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('falls back to canonical fixtures when the file does not exist yet', async () => {
    const filePath = makeTempFile('issues.json')
    const adapter = new JsonFileIssueTrackerAdapter(filePath)

    const milestoneTickets = await adapter.listTicketsByMilestone('software-factory-ux')
    const numberedTickets = await adapter.listTicketsByNumbers([425])
    const openCrs = await adapter.listOpenChangeRequests()
    const linkedCrs = await adapter.listChangeRequestsForTickets([425])

    expect(milestoneTickets).toHaveLength(4)
    expect(numberedTickets).toHaveLength(1)
    expect(openCrs).toHaveLength(2)
    expect(linkedCrs).toHaveLength(1)
  })

  it('reads newly written tickets immediately across all tracker queries', async () => {
    const filePath = makeTempFile('issues.json')
    const seed = createCanonicalIssueFixtures()
    writeIssueFixturesFile(filePath, seed)

    const adapter = new JsonFileIssueTrackerAdapter(filePath)
    expect(await adapter.listTicketsByMilestone('delivery-ready-epic')).toStrictEqual([])

    const appended = {
      ...seed,
      tickets: [
        ...seed.tickets,
        {
          number: 901,
          title: 'D1.1: Create open issue',
          state: 'open' as const,
          url: 'https://github.com/living-architecture/living-architecture/issues/901',
          milestoneTitle: 'delivery-ready-epic',
          labels: ['factory'],
          updatedAt: '2026-12-03T12:00:00.000Z',
        },
      ],
    }
    writeIssueFixturesFile(filePath, appended)

    expect(await adapter.listTicketsByMilestone('delivery-ready-epic')).toHaveLength(1)
    expect(await adapter.listTicketsByNumbers([901])).toHaveLength(1)
  })

  it('rejects malformed JSON, wrong shapes, and invalid ticket records', () => {
    const badJsonPath = makeTempFile('bad.json')
    writeIssueFixturesFile(badJsonPath, createCanonicalIssueFixtures())
    writeFileSync(badJsonPath, '{ not valid json', 'utf8')
    expect(() => readIssueFixturesFile(badJsonPath)).toThrow(/Invalid issue fixtures file/u)

    const badShapePath = makeTempFile('shape.json')
    writeIssueFixturesFile(badShapePath, createCanonicalIssueFixtures())
    writeFileSync(badShapePath, JSON.stringify({ tickets: 'not-an-array' }), 'utf8')
    expect(() => readIssueFixturesFile(badShapePath)).toThrow(/Invalid issue fixtures file/u)

    const badTicketPath = makeTempFile('ticket.json')
    writeIssueFixturesFile(badTicketPath, createCanonicalIssueFixtures())
    writeFileSync(badTicketPath, JSON.stringify({ tickets: [{ number: -1 }], changeRequests: [] }))
    expect(() => readIssueFixturesFile(badTicketPath)).toThrow(/ticket:/u)
  })
})
