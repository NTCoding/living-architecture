import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanonicalIssueFixtures } from './canonical-issue-fixtures'
import { writeIssueFixturesFile } from './json-file-issue-store'
import { JsonFileIssueTrackerLoader } from './json-file-issue-tracker-loader'

const temporaryDirectories: string[] = []

function makeTempFile(filename: string): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'sf-issues-test-'))
  temporaryDirectories.push(directory)
  return path.join(directory, 'nested', filename)
}

describe('JsonFileIssueTrackerLoader', () => {
  afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('falls back to canonical fixtures when the file does not exist yet', async () => {
    const filePath = makeTempFile('issues.json')
    const loader = new JsonFileIssueTrackerLoader(filePath)

    const milestoneTickets = (await loader.loadTicketsByMilestone('software-factory-ux')).tickets
    const numberedTickets = (await loader.loadTicketsByNumbers([425])).tickets
    const openCrs = (await loader.loadOpenChangeRequests()).changeRequests
    const linkedCrs = (await loader.loadChangeRequestsForTickets([425])).changeRequests

    expect(milestoneTickets).toHaveLength(4)
    expect(numberedTickets).toHaveLength(1)
    expect(openCrs).toHaveLength(2)
    expect(linkedCrs).toHaveLength(1)
  })

  it('reads newly written tickets immediately across all tracker queries', async () => {
    const filePath = makeTempFile('issues.json')
    const seed = createCanonicalIssueFixtures()
    writeIssueFixturesFile(filePath, seed)

    const loader = new JsonFileIssueTrackerLoader(filePath)
    expect((await loader.loadTicketsByMilestone('delivery-ready-epic')).tickets).toStrictEqual([])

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

    expect((await loader.loadTicketsByMilestone('delivery-ready-epic')).tickets).toHaveLength(1)
    expect((await loader.loadTicketsByNumbers([901])).tickets).toHaveLength(1)
  })
})
