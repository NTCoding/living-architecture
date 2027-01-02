import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { makeTempDir } from './__fixtures__/task-creation-epic'
import { sandboxIssuesFileOf } from './issue-tracker-cli'

describe('sandboxIssuesFileOf', () => {
  it('returns the issues file of the sandbox around a planning directory', () => {
    const sandbox = makeTempDir('sf-issue-tracker-')
    const issuesFilePath = path.join(sandbox, '.factory', 'issues.json')
    mkdirSync(path.dirname(issuesFilePath))
    writeFileSync(issuesFilePath, '{}')

    expect(sandboxIssuesFileOf(path.join(sandbox, 'artifacts', 'planning', 'PRDs'))).toBe(
      issuesFilePath,
    )
  })

  it('returns undefined for a planning directory outside a sandbox', () => {
    const repository = makeTempDir('sf-issue-tracker-')

    expect(sandboxIssuesFileOf(path.join(repository, 'artifacts', 'planning', 'PRDs'))).toBe(
      undefined,
    )
  })
})
