import { z } from 'zod'
import { gitBlobIdOf } from './git-blob-id'
import type { GitHubCommandOutput } from './github-cli-model'

const DEFAULT_BRANCH = 'main'
const TREES = 'repos/{owner}/{repo}/git/trees/'
const RECURSIVE = '?recursive=1'

/** @riviere-role external-client-model */
export interface StandInGhBranch {
  readonly name: string
  readonly head: string
  readonly files: readonly { readonly path: string; readonly id: string }[]
  /** The open pull request that would merge the branch. */
  readonly pullRequestNumber?: number | undefined
}

const commitSchema = z.object({
  variables: z.object({
    input: z.object({
      branch: z.object({ branchName: z.string() }),
      expectedHeadOid: z.string(),
      fileChanges: z.object({
        additions: z.array(z.object({ path: z.string(), contents: z.string() })),
        deletions: z.array(z.object({ path: z.string() })),
      }),
    }),
  }),
})

/** @riviere-role external-client-model */
export interface StandInGhCommit {
  readonly branchName: string
  readonly expectedHead: string
  readonly added: StandInGhBranch['files']
  readonly deletedPaths: readonly string[]
}

/**
 * @riviere-role external-client-service
 * The commit in a request to GitHub, with the git ids of the files that it adds.
 */
export async function readStandInGhCommit(request: string | undefined): Promise<StandInGhCommit> {
  const { branch, expectedHeadOid, fileChanges } = commitSchema.parse(JSON.parse(String(request)))
    .variables.input
  return {
    branchName: branch.branchName,
    expectedHead: expectedHeadOid,
    added: await Promise.all(
      fileChanges.additions.map(async ({ path, contents }) => ({
        path,
        id: await gitBlobIdOf(bytesOf(contents)),
      })),
    ),
    deletedPaths: fileChanges.deletions.map((file) => file.path),
  }
}

/**
 * @riviere-role external-client-service
 * The branches of the stand-in for gh. It knows the files of a branch by their git ids only, because
 * nothing in the factory reads a file back from GitHub.
 */
export class StandInGhBranches {
  constructor(readonly branches: readonly StandInGhBranch[]) {}

  /** The files of one directory, as the tree of a commit lists them. */
  treeAt(address: string): GitHubCommandOutput {
    const [commit, encodedDirectory] = address.replace(TREES, '').replace(RECURSIVE, '').split(':')
    const directory = `${decodeURIComponent(String(encodedDirectory))}/`
    const files = this.filesAt(String(commit)).filter((file) => file.path.startsWith(directory))
    if (files.length === 0) {
      return { exitCode: 1, stdout: '', stderr: 'gh: Not Found (HTTP 404)' }
    }
    return {
      exitCode: 0,
      stdout: JSON.stringify({
        tree: files.map((file) => ({
          path: file.path.slice(directory.length),
          type: 'blob',
          sha: file.id,
        })),
      }),
      stderr: '',
    }
  }

  defaultHead(): string {
    return this.at('HEAD')
      .map((branch) => branch.head)
      .join('')
  }

  withBranch(name: string): StandInGhBranches {
    const files = this.filesAt('HEAD')
    return new StandInGhBranches([...this.branches, { name, head: this.defaultHead(), files }])
  }

  withPullRequest(name: string, pullRequestNumber: number): StandInGhBranches {
    return this.withChanged(name, (branch) => ({ ...branch, pullRequestNumber }))
  }

  /** The branches after a commit, or nothing when the branch isn't on the commit it expects. */
  withCommit(commit: StandInGhCommit): StandInGhBranches | undefined {
    if (this.at(commit.expectedHead).length === 0) {
      return undefined
    }
    const replaced = new Set([...commit.added.map((file) => file.path), ...commit.deletedPaths])
    return this.withChanged(commit.branchName, (before) => ({
      ...before,
      head: `${before.head}+`,
      files: [...before.files.filter((file) => !replaced.has(file.path)), ...commit.added],
    }))
  }

  private filesAt(commit: string): StandInGhBranch['files'] {
    return this.at(commit).flatMap((branch) => branch.files)
  }

  /** A new branch is on the same commit as the default branch, so only the first one counts. */
  private at(commit: string): readonly StandInGhBranch[] {
    return this.branches
      .filter((branch) =>
        commit === 'HEAD' ? branch.name === DEFAULT_BRANCH : branch.head === commit,
      )
      .slice(0, 1)
  }

  private withChanged(
    name: string,
    change: (branch: StandInGhBranch) => StandInGhBranch,
  ): StandInGhBranches {
    return new StandInGhBranches(
      this.branches.map((branch) => (branch.name === name ? change(branch) : branch)),
    )
  }
}

function bytesOf(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (character) => Number(character.codePointAt(0)))
}
