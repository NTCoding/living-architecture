import { z } from 'zod'
import { GitHubCliUnavailableError } from './github-cli-error'
import type { GitHubCommandRunner } from './github-cli-model'

const REPOSITORY = 'repos/{owner}/{repo}'
const DEFAULT_BRANCH = 'HEAD'
const NOT_FOUND = 'HTTP 404'
const OPEN_PULL_REQUEST_LIMIT = '200'
const CREATED_PULL_REQUEST = /^https:\S+\/(\d+)$/mu

const COMMIT_MUTATION = `mutation ($input: CreateCommitOnBranchInput!) {
  createCommitOnBranch(input: $input) { commit { oid } }
}`

/** @riviere-role external-client-model */
export interface GitHubFile {
  readonly path: string
  readonly contents: Uint8Array
}

/** @riviere-role external-client-model */
export interface GitHubCommitRequest {
  readonly branch: string
  /** The commit the branch is on. GitHub refuses the new commit when the branch has moved. */
  readonly expectedHead: string
  readonly headline: string
  readonly written: readonly GitHubFile[]
  readonly removed: readonly string[]
}

/** @riviere-role external-client-model */
export interface GitHubPullRequestCreateRequest {
  readonly branch: string
  readonly title: string
  readonly body: string
}

/** @riviere-role external-client-model */
export interface GitHubBranchPullRequest {
  readonly number: number
  readonly url: string
  readonly branch: string
  readonly head: string
}

const treeSchema = z.object({
  tree: z.array(z.object({ path: z.string(), type: z.string(), sha: z.string() })),
})

const pullRequestsSchema = z.array(
  z
    .object({
      number: z.number().int().positive(),
      url: z.string().min(1),
      headRefName: z.string().min(1),
      headRefOid: z.string().min(1),
    })
    .transform(({ number, url, headRefName, headRefOid }) => ({
      number,
      url,
      branch: headRefName,
      head: headRefOid,
    })),
)

/**
 * @riviere-role external-client-service
 * Reads and commits files on GitHub itself, so the branch and the files of the checkout stay as they
 * are.
 */
export class GitHubCliFilesClient {
  constructor(private readonly runner: GitHubCommandRunner) {}

  /** The files of a directory with their git ids, by their path inside it. */
  async listFileIds(input: {
    readonly directory: string
    /** The default branch when it is left out. */
    readonly commit?: string | undefined
  }): Promise<ReadonlyMap<string, string>> {
    const tree = `${input.commit ?? DEFAULT_BRANCH}:${encodeURIComponent(input.directory)}`
    const args = ['api', `${REPOSITORY}/git/trees/${tree}?recursive=1`]
    const output = await this.runner.runGhCommand(args)
    if (output.exitCode !== 0 && output.stderr.includes(NOT_FOUND)) {
      return new Map()
    }
    const { tree: entries } = parsedWith(treeSchema, args, stdoutOf(args, output))
    return new Map(
      entries.filter((entry) => entry.type === 'blob').map((entry) => [entry.path, entry.sha]),
    )
  }

  async findOpenPullRequest(branchPrefix: string): Promise<GitHubBranchPullRequest | undefined> {
    const args = [
      'pr',
      'list',
      '--state',
      'open',
      '--limit',
      OPEN_PULL_REQUEST_LIMIT,
      '--json',
      'number,url,headRefName,headRefOid',
    ]
    const pullRequests = parsedWith(pullRequestsSchema, args, await this.run(args))
    return pullRequests.find((pullRequest) => pullRequest.branch.startsWith(branchPrefix))
  }

  /** Creates the branch from the default branch and returns the commit it is on. */
  async createBranch(branch: string): Promise<string> {
    const head = (
      await this.run(['api', `${REPOSITORY}/commits/${DEFAULT_BRANCH}`, '--jq', '.sha'])
    ).trim()
    await this.run([
      'api',
      '-X',
      'POST',
      `${REPOSITORY}/git/refs`,
      '-f',
      `ref=refs/heads/${branch}`,
      '-f',
      `sha=${head}`,
    ])
    return head
  }

  async commitFiles(request: GitHubCommitRequest): Promise<void> {
    const repository = (
      await this.run(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'])
    ).trim()
    const input = {
      branch: { repositoryNameWithOwner: repository, branchName: request.branch },
      expectedHeadOid: request.expectedHead,
      message: { headline: request.headline },
      fileChanges: {
        additions: request.written.map(({ path, contents }) => ({
          path,
          contents: base64Of(contents),
        })),
        deletions: request.removed.map((path) => ({ path })),
      },
    }
    await this.run(
      ['api', 'graphql', '--input', '-'],
      JSON.stringify({ query: COMMIT_MUTATION, variables: { input } }),
    )
  }

  async createPullRequest(
    request: GitHubPullRequestCreateRequest,
  ): Promise<{ readonly number: number; readonly url: string }> {
    const args = [
      'pr',
      'create',
      '--head',
      request.branch,
      '--title',
      request.title,
      '--body',
      request.body,
    ]
    const stdout = await this.run(args)
    const created = CREATED_PULL_REQUEST.exec(stdout)
    if (created === null) {
      throw new GitHubCliUnavailableError(
        `'gh pr create' did not print the URL of the pull request: ${stdout.trim()}`,
      )
    }
    return { number: Number(created[1]), url: created[0] }
  }

  private async run(args: readonly string[], input?: string): Promise<string> {
    return stdoutOf(args, await this.runner.runGhCommand(args, input))
  }
}

function stdoutOf(
  args: readonly string[],
  output: Awaited<ReturnType<GitHubCommandRunner['runGhCommand']>>,
): string {
  if (output.exitCode === 0) {
    return output.stdout
  }
  throw new GitHubCliUnavailableError(
    `'gh ${args.slice(0, 2).join(' ')}' exited with ${String(output.exitCode)}: ${output.stderr.trim()}`,
  )
}

function parsedWith<T>(schema: z.ZodType<T>, args: readonly string[], stdout: string): T {
  const parsed = schema.safeParse(jsonOf(stdout))
  if (parsed.success) {
    return parsed.data
  }
  throw new GitHubCliUnavailableError(
    `'gh ${args.slice(0, 2).join(' ')}' returned a shape this app does not understand.`,
  )
}

function jsonOf(stdout: string): unknown {
  try {
    return JSON.parse(stdout)
  } catch {
    return undefined
  }
}

function base64Of(contents: Uint8Array): string {
  return btoa([...contents].map((byte) => String.fromCodePoint(byte)).join(''))
}
