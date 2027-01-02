import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createCanonicalIssueFixtures } from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'
import { expect, it, onTestFinished } from 'vitest'
import { closeStandInTickets } from './close-stand-in-tickets'

const MILESTONE = 'role-check-incremental-cache'

it('closes the tickets of 1 epic and leaves the others open', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'sf-close-tickets-'))
  onTestFinished(() => {
    rmSync(directory, { recursive: true, force: true })
  })
  const issuesFile = path.join(directory, 'issues.json')

  closeStandInTickets(issuesFile, MILESTONE)

  const { issues } = new StandInGhJsonFile(issuesFile, createCanonicalIssueFixtures()).read()
  const openMilestones = issues
    .filter((issue) => issue.state === 'OPEN')
    .map((issue) => issue.milestone?.title)
  expect(openMilestones).not.toContain(MILESTONE)
  expect(openMilestones).toContain('riviere-extraction-workflows-v1')
})
