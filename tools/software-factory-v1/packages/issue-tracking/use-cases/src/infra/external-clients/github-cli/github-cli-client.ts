import { GitHubCliUnavailableError } from './github-cli-error'
import {
  parseGitHubIssueRecord,
  parseGitHubIssueRecords,
  parseGitHubPullRequestRecords,
  type GitHubCommandOutput,
  type GitHubCommandRunner,
  type GitHubIssueRecord,
  type GitHubParseResult,
  type GitHubPullRequestRecord,
} from './github-cli-model'

const DEFAULT_CACHE_TTL_MILLISECONDS = 30_000
const LIST_LIMIT = '500'
const ISSUE_FIELDS = 'number,title,state,url,labels,milestone,updatedAt'
const PULL_REQUEST_FIELDS =
  'number,title,state,isDraft,url,reviewDecision,closingIssuesReferences,updatedAt'

interface CacheEntry {
  readonly expiresAt: number
  readonly stdout: string
}

/** @riviere-role external-client-model */
export interface GitHubCliClientOptions {
  readonly now?: (() => number) | undefined
  readonly cacheTtlMilliseconds?: number | undefined
}

/** @riviere-role external-client-service */
export class GitHubCliClient {
  private readonly cache = new Map<string, CacheEntry>()
  private readonly now: () => number
  private readonly cacheTtlMilliseconds: number

  constructor(
    private readonly runner: GitHubCommandRunner,
    options: GitHubCliClientOptions = {},
  ) {
    this.now = options.now ?? Date.now
    this.cacheTtlMilliseconds = options.cacheTtlMilliseconds ?? DEFAULT_CACHE_TTL_MILLISECONDS
  }

  refresh(): void {
    this.cache.clear()
  }

  async listIssuesByMilestone(milestoneTitle: string): Promise<readonly GitHubIssueRecord[]> {
    const json = await this.readJson([
      'issue',
      'list',
      '--milestone',
      milestoneTitle,
      '--state',
      'all',
      '--limit',
      LIST_LIMIT,
      '--json',
      ISSUE_FIELDS,
    ])
    return readOrUnavailable('gh issue list', parseGitHubIssueRecords(json))
  }

  async getIssue(issueNumber: number): Promise<GitHubIssueRecord> {
    const json = await this.readJson(['issue', 'view', String(issueNumber), '--json', ISSUE_FIELDS])
    return readOrUnavailable('gh issue view', parseGitHubIssueRecord(json))
  }

  async listPullRequests(state: 'open' | 'all'): Promise<readonly GitHubPullRequestRecord[]> {
    const json = await this.readJson([
      'pr',
      'list',
      '--state',
      state,
      '--limit',
      LIST_LIMIT,
      '--json',
      PULL_REQUEST_FIELDS,
    ])
    return readOrUnavailable('gh pr list', parseGitHubPullRequestRecords(json))
  }

  private async readJson(args: readonly string[]): Promise<unknown> {
    const stdout = await this.readStdout(args)
    try {
      return JSON.parse(stdout)
    } catch {
      throw new GitHubCliUnavailableError(
        `'gh ${args.join(' ')}' did not return JSON. Check that 'gh' is installed and authenticated.`,
      )
    }
  }

  private async readStdout(args: readonly string[]): Promise<string> {
    const cacheKey = args.join(' ')
    const cached = this.cache.get(cacheKey)
    if (cached !== undefined && cached.expiresAt > this.now()) {
      return cached.stdout
    }
    const output = await this.runner.runGhCommand(args)
    if (output.exitCode !== 0) {
      throw new GitHubCliUnavailableError(describeFailure(args, output))
    }
    this.cache.set(cacheKey, {
      expiresAt: this.now() + this.cacheTtlMilliseconds,
      stdout: output.stdout,
    })
    return output.stdout
  }
}

function readOrUnavailable<T>(command: string, result: GitHubParseResult<T>): T {
  if (result.success) {
    return result.data
  }
  throw new GitHubCliUnavailableError(
    `'${command}' returned a shape this app does not understand: ${result.issues.join('; ')}`,
  )
}

function describeFailure(args: readonly string[], output: GitHubCommandOutput): string {
  const detail = output.stderr.trim() === '' ? 'no output' : output.stderr.trim()
  return `'gh ${args.join(' ')}' exited with ${String(output.exitCode)}: ${detail}. Check that 'gh' is installed and authenticated.`
}
