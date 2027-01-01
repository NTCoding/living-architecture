import type { GitHubCliFilesClient } from '../../../../infra/external-clients/github-cli/github-cli-files-client'

/**
 * @riviere-role data-access-storage
 * The files that a commit has in the directories of a plan, with the id of each one. Without a
 * commit, they are the files on the main branch.
 */
export async function listPlanFileIds(
  github: GitHubCliFilesClient,
  directories: readonly string[],
  commit?: string,
): Promise<ReadonlyMap<string, string>> {
  const files = await Promise.all(
    directories.map(async (directory) => {
      const ids = await github.listFileIds({ directory, commit })
      return Array.from(ids, ([path, id]) => [`${directory}/${path}`, id] as const)
    }),
  )
  return new Map(files.flat())
}
