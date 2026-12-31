import { existsSync } from 'node:fs'
import path from 'node:path'
import {
  createCanonicalIssueFixtures,
  GitHubCliClient,
  StandInGh,
} from '@software-factory/issue-tracking-use-cases'
import {
  createGhCommandRunner,
  StandInGhJsonFile,
} from '@software-factory/issue-tracking-use-cases/node'

/**
 * Where a run opens its issues: in the JSON file it was given, through the stand-in for gh, or on
 * GitHub, in this repository, through gh itself.
 * @riviere-role main
 */
export function gitHubCliOf(issuesFilePath: string | undefined): GitHubCliClient {
  return new GitHubCliClient(
    issuesFilePath === undefined
      ? createGhCommandRunner()
      : new StandInGh(new StandInGhJsonFile(issuesFilePath, createCanonicalIssueFixtures())),
  )
}

/**
 * The issues file of the sandbox a planning directory is in, or nothing for a real planning
 * directory. A sandbox keeps its issues in a file, so planning in one never opens an issue on GitHub.
 * @riviere-role main
 */
export function sandboxIssuesFileOf(artifactsDirectory: string): string | undefined {
  const issuesFilePath = path.resolve(artifactsDirectory, '../../../.factory/issues.json')
  return existsSync(issuesFilePath) ? issuesFilePath : undefined
}
