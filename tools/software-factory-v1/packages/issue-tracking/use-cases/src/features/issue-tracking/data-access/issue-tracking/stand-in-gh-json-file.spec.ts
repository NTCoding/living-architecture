import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { JsonFileParseError } from '../../../../infra/external-clients/node-fs/json-file-client'
import { createCanonicalIssueFixtures } from './canonical-issue-fixtures'
import { InvalidStandInGhFileError, StandInGhJsonFile } from './stand-in-gh-json-file'

const workspace = { directory: '' }

beforeEach(() => {
  workspace.directory = mkdtempSync(path.join(tmpdir(), 'sf-stand-in-gh-'))
})

afterEach(() => {
  rmSync(workspace.directory, { recursive: true, force: true })
})

function issuesFile(): StandInGhJsonFile {
  return new StandInGhJsonFile(
    path.join(workspace.directory, 'issues.json'),
    createCanonicalIssueFixtures(),
  )
}

describe('StandInGhJsonFile', () => {
  it('starts from the records it is given while there is no file', () => {
    expect(issuesFile().read()).toStrictEqual(createCanonicalIssueFixtures())
  })

  it('reads back what another process wrote', () => {
    const written = { ...createCanonicalIssueFixtures(), milestones: ['role-cache'] }

    issuesFile().write(written)

    expect(issuesFile().read()).toStrictEqual(written)
  })

  it('refuses a file that is not JSON', () => {
    writeFileSync(path.join(workspace.directory, 'issues.json'), 'not json')

    expect(() => issuesFile().read()).toThrow(JsonFileParseError)
  })

  it.each([
    { what: 'no lists', content: '{}' },
    {
      what: 'a broken issue',
      content:
        '{"issues":[{"number":1}],"pullRequests":[],"milestones":[],"closedMilestones":[],"labels":[]}',
    },
    {
      what: 'a broken pull request',
      content:
        '{"issues":[],"pullRequests":[{"number":1}],"milestones":[],"closedMilestones":[],"labels":[]}',
    },
  ])('refuses a file with $what', ({ content }) => {
    writeFileSync(path.join(workspace.directory, 'issues.json'), content)

    expect(() => issuesFile().read()).toThrow(InvalidStandInGhFileError)
  })
})
