import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  createCanonicalIssueFixtures,
  GitHubCliFilesClient,
  StandInGh,
} from '@software-factory/issue-tracking-use-cases'
import { StandInGhJsonFile } from '@software-factory/issue-tracking-use-cases/node'
import { describe, expect, it, onTestFinished } from 'vitest'
import { mergeStandInPlan } from './merge-stand-in-plan'

const DIRECTORY = 'planning/PRDs/invoice-export'

function newIssuesFile(): string {
  const directory = mkdtempSync(path.join(tmpdir(), 'sf-merge-plan-'))
  onTestFinished(() => {
    rmSync(directory, { recursive: true, force: true })
  })
  return path.join(directory, 'issues.json')
}

describe('mergeStandInPlan', () => {
  it('puts the files of the pull request on the main branch', async () => {
    const issuesFile = newIssuesFile()
    const github = new GitHubCliFilesClient(
      new StandInGh(new StandInGhJsonFile(issuesFile, createCanonicalIssueFixtures())),
    )
    const branch = 'plan/invoice-export/1'
    await github.commitFiles({
      branch,
      expectedHead: await github.createBranch(branch),
      headline: 'docs(planning): put the plan of invoice-export on main',
      written: [{ path: `${DIRECTORY}/prd.md`, contents: new TextEncoder().encode('# Plan\n') }],
      removed: [],
    })
    await github.createPullRequest({ branch, title: 'docs: add a plan', body: 'The plan.' })

    mergeStandInPlan(issuesFile, 'invoice-export')

    expect([...(await github.listFileIds({ directory: DIRECTORY })).keys()]).toStrictEqual([
      'prd.md',
    ])
    expect(await github.findOpenPullRequest('plan/invoice-export/')).toBeUndefined()
  })

  it('refuses an epic without a pull request', () => {
    expect(() => {
      mergeStandInPlan(newIssuesFile(), 'invoice-export')
    }).toThrow('The stand-in for GitHub has no pull request with the plan of "invoice-export".')
  })
})
