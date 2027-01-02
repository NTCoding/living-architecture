import { GitHubCliUnavailableError } from './github-cli-error'
import type { GitHubCommandOutput, GitHubCommandRunner } from './github-command'
import {
  parseGitHubIssueBodyRecords,
  parseGitHubIssueRecord,
  parseGitHubIssueRecords,
  type GitHubIssueCreateRequest,
  type GitHubIssueEnsureRequest,
  type GitHubIssueRecord,
} from './github-issue'
import { parseGitHubLabelRecords, type GitHubLabelCreateRequest } from './github-label'
import type { GitHubParseResult } from './github-parse-result'
import { parseGitHubPullRequestRecords, type GitHubPullRequestRecord } from './github-pull-request'

const DEFAULT_CACHE_TTL_MILLISECONDS = 30_000
const DEFAULT_CACHE_WARMING_INTERVAL_MILLISECONDS = 60_000
const LIST_LIMIT = '500'
const ISSUE_FIELDS = 'number,title,state,url,labels,assignees,milestone,updatedAt'
const PULL_REQUEST_FIELDS =
  'number,title,state,isDraft,url,reviewDecision,closingIssuesReferences,updatedAt'
const CREATED_ISSUE_NUMBER_PATTERN = /\/(\d+)\/*$/
const NON_EMPTY_LINE_PATTERN = /\S/
const REPOSITORY_MILESTONES = 'repos/{owner}/{repo}/milestones'
const WRITE_PERMISSIONS = ['ADMIN', 'MAINTAIN', 'WRITE']

interface CacheEntry {
  readonly expiresAt: number
  readonly stdout: string
}

/** @riviere-role external-client-model */
export interface GitHubCliClientOptions {
  readonly now?: (() => number) | undefined
  readonly cacheTtlMilliseconds?: number | undefined
}

/** @riviere-role external-client-model */
export interface GitHubCliCacheWarmingOptions {
  readonly intervalMilliseconds?: number | undefined
  readonly reportFailure?: ((error: unknown) => void) | undefined
}

/** @riviere-role external-client-service */
export class GitHubCliClient {
  private readonly cache = new Map<string, CacheEntry>()
  private readonly readsInFlight = new Map<string, Promise<string>>()
  private readonly now: () => number
  private readonly cacheTtlMilliseconds: number
  private cacheWarmingTimer: ReturnType<typeof setInterval> | null = null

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

  startPullRequestCacheWarming(options: GitHubCliCacheWarmingOptions = {}): void {
    if (this.cacheWarmingTimer !== null) {
      return
    }
    const intervalMilliseconds =
      options.intervalMilliseconds ?? DEFAULT_CACHE_WARMING_INTERVAL_MILLISECONDS
    const reportFailure = options.reportFailure ?? reportFailureToStderr
    this.cacheWarmingTimer = setInterval(() => {
      void this.warmPullRequestCache(reportFailure)
    }, intervalMilliseconds)
    void this.warmPullRequestCache(reportFailure)
  }

  stopPullRequestCacheWarming(): void {
    if (this.cacheWarmingTimer === null) {
      return
    }
    clearInterval(this.cacheWarmingTimer)
    this.cacheWarmingTimer = null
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

  async listOpenIssues(): Promise<readonly GitHubIssueRecord[]> {
    const json = await this.readJson([
      'issue',
      'list',
      '--state',
      'open',
      '--limit',
      LIST_LIMIT,
      '--json',
      ISSUE_FIELDS,
    ])
    return readOrUnavailable('gh issue list', parseGitHubIssueRecords(json))
  }

  /** Assigns the issue to the person that gh is signed in as. */
  async assignIssueToMe(issueNumber: number): Promise<void> {
    await this.runStdout(['issue', 'edit', String(issueNumber), '--add-assignee', '@me'])
    this.cache.clear()
  }

  async getIssue(issueNumber: number): Promise<GitHubIssueRecord> {
    const json = await this.readJson(['issue', 'view', String(issueNumber), '--json', ISSUE_FIELDS])
    return readOrUnavailable('gh issue view', parseGitHubIssueRecord(json))
  }

  async createIssue(request: GitHubIssueCreateRequest): Promise<GitHubIssueRecord> {
    const args = [
      'issue',
      'create',
      '--title',
      request.title,
      '--body',
      request.body,
      '--milestone',
      request.milestoneTitle,
      ...request.labels.flatMap((label) => ['--label', label]),
    ]
    const createdIssueUrl = await this.runStdout(args)
    const issueNumber = issueNumberFromCreatedIssueUrl(args, createdIssueUrl)
    this.cache.clear()
    return this.getIssue(issueNumber)
  }

  /** Opens the issue, unless the milestone already has one whose body has the identifying line. */
  async ensureIssue(request: GitHubIssueEnsureRequest): Promise<GitHubIssueRecord> {
    const alreadyOpened = await this.findIssueNumber(request)
    return alreadyOpened === undefined ? this.createIssue(request) : this.getIssue(alreadyOpened)
  }

  /** Creates nothing, so it can run before there is anything to write. */
  async requireWriteAccess(): Promise<void> {
    const permission = (
      await this.runStdout([
        'repo',
        'view',
        '--json',
        'viewerPermission',
        '--jq',
        '.viewerPermission',
      ])
    ).trim()
    if (!WRITE_PERMISSIONS.includes(permission)) {
      throw new GitHubCliUnavailableError(
        `The account that 'gh' is signed in to can't write to this repository. Its permission is '${permission}'.`,
      )
    }
  }

  async ensureMilestone(title: string): Promise<void> {
    if ((await this.findMilestoneNumber(title)) === undefined) {
      await this.runStdout(['api', '-X', 'POST', REPOSITORY_MILESTONES, '-f', `title=${title}`])
    }
  }

  /** Closes the milestone. A repository without that milestone has nothing to close. */
  async closeMilestone(title: string): Promise<void> {
    const milestoneNumber = await this.findMilestoneNumber(title)
    if (milestoneNumber !== undefined) {
      await this.runStdout([
        'api',
        '-X',
        'PATCH',
        `${REPOSITORY_MILESTONES}/${milestoneNumber}`,
        '-f',
        'state=closed',
      ])
    }
  }

  private async findMilestoneNumber(title: string): Promise<string | undefined> {
    const numberedTitles = await this.runStdout([
      'api',
      `${REPOSITORY_MILESTONES}?state=all&per_page=100`,
      '--paginate',
      '--jq',
      '.[] | "\\(.number)\\t\\(.title)"',
    ])
    return numberedTitles
      .split('\n')
      .map((line) => line.split('\t'))
      .find(([, milestoneTitle]) => milestoneTitle === title)?.[0]
  }

  async ensureLabel(request: GitHubLabelCreateRequest): Promise<void> {
    const args = [
      'label',
      'list',
      '--search',
      request.name,
      '--limit',
      LIST_LIMIT,
      '--json',
      'name',
    ]
    const labels = readOrUnavailable(
      'gh label list',
      parseGitHubLabelRecords(jsonFrom(args, await this.runStdout(args))),
    )
    if (labels.some((label) => label.name === request.name)) {
      return
    }
    await this.runStdout([
      'label',
      'create',
      request.name,
      '--description',
      request.description,
      '--color',
      request.color,
    ])
  }

  /** Asks GitHub itself rather than the cache, because a second issue can't be taken back. */
  private async findIssueNumber(request: GitHubIssueEnsureRequest): Promise<number | undefined> {
    const args = [
      'issue',
      'list',
      '--milestone',
      request.milestoneTitle,
      '--state',
      'all',
      '--limit',
      LIST_LIMIT,
      '--json',
      'number,body',
    ]
    const issues = readOrUnavailable(
      'gh issue list',
      parseGitHubIssueBodyRecords(jsonFrom(args, await this.runStdout(args))),
    )
    return issues.find((issue) => issue.body.split(/\r?\n/u).includes(request.identifyingLine))
      ?.number
  }

  async listPullRequests(state: 'open' | 'all'): Promise<readonly GitHubPullRequestRecord[]> {
    const json = await this.readJson(pullRequestListArgs(state))
    return readOrUnavailable('gh pr list', parseGitHubPullRequestRecords(json))
  }

  private async warmPullRequestCache(reportFailure: (error: unknown) => void): Promise<void> {
    const args = pullRequestListArgs('all')
    try {
      await this.startRead(args.join(' '), args)
    } catch (error) {
      reportFailure(error)
    }
  }

  private async readJson(args: readonly string[]): Promise<unknown> {
    return jsonFrom(args, await this.readStdout(args))
  }

  private async readStdout(args: readonly string[]): Promise<string> {
    const cacheKey = args.join(' ')
    const cached = this.cache.get(cacheKey)
    if (cached !== undefined && cached.expiresAt > this.now()) {
      return cached.stdout
    }
    return this.startRead(cacheKey, args)
  }

  private async startRead(cacheKey: string, args: readonly string[]): Promise<string> {
    const readInFlight = this.readsInFlight.get(cacheKey)
    if (readInFlight !== undefined) {
      return readInFlight
    }
    const read = this.readAndCache(cacheKey, args)
    this.readsInFlight.set(cacheKey, read)
    return read
  }

  private async readAndCache(cacheKey: string, args: readonly string[]): Promise<string> {
    try {
      const stdout = await this.runStdout(args)
      this.cache.set(cacheKey, {
        expiresAt: this.now() + this.cacheTtlMilliseconds,
        stdout,
      })
      return stdout
    } finally {
      this.readsInFlight.delete(cacheKey)
    }
  }

  private async runStdout(args: readonly string[]): Promise<string> {
    const output = await this.runner.runGhCommand(args)
    if (output.exitCode !== 0) {
      throw new GitHubCliUnavailableError(describeFailure(args, output))
    }
    return output.stdout
  }
}

function jsonFrom(args: readonly string[], stdout: string): unknown {
  try {
    return JSON.parse(stdout)
  } catch {
    throw new GitHubCliUnavailableError(
      `'${commandOf(args)}' did not return JSON. Check that 'gh' is installed and authenticated.`,
    )
  }
}

function reportFailureToStderr(error: unknown): void {
  console.error(error)
}

function pullRequestListArgs(state: 'open' | 'all'): readonly string[] {
  return ['pr', 'list', '--state', state, '--limit', LIST_LIMIT, '--json', PULL_REQUEST_FIELDS]
}

function readOrUnavailable<T>(command: string, result: GitHubParseResult<T>): T {
  if (result.success) {
    return result.data
  }
  throw new GitHubCliUnavailableError(
    `'${command}' returned a shape this app does not understand: ${result.issues.join('; ')}`,
  )
}

function issueNumberFromCreatedIssueUrl(args: readonly string[], stdout: string): number {
  const lastLine = stdout
    .split('\n')
    .filter((line) => NON_EMPTY_LINE_PATTERN.test(line))
    .at(-1)
  const matched = lastLine === undefined ? null : CREATED_ISSUE_NUMBER_PATTERN.exec(lastLine.trim())
  if (matched === null) {
    throw new GitHubCliUnavailableError(describeMissingCreatedIssue(args, stdout))
  }
  return Number.parseInt(String(matched[1]), 10)
}

/** The command without its options, because an option can contain the whole text of an issue. */
function commandOf(args: readonly string[]): string {
  const firstOption = args.findIndex((argument) => argument.startsWith('--'))
  return ['gh', ...(firstOption === -1 ? args : args.slice(0, firstOption))].join(' ')
}

function describeMissingCreatedIssue(args: readonly string[], stdout: string): string {
  const detail = stdout.trim() === '' ? 'no output' : stdout.trim()
  return `'${commandOf(args)}' did not print the URL of the issue it created: ${detail}. Check that 'gh' is installed and authenticated.`
}

function describeFailure(args: readonly string[], output: GitHubCommandOutput): string {
  const detail = output.stderr.trim() === '' ? 'no output' : output.stderr.trim().replace(/\.$/, '')
  return `'${commandOf(args)}' exited with ${String(output.exitCode)}: ${detail}. Check that 'gh' is installed and authenticated.`
}
