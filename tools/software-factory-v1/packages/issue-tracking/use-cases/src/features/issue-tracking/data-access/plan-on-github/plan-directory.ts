import path from 'node:path'
import { gitBlobIdOf } from '../../../../infra/external-clients/github-cli/git-blob-id'
import {
  readDirectoryFiles,
  repositoryPathOf,
} from '../../../../infra/external-clients/node-fs/directory-files-client'

/** @riviere-role data-access-model */
export interface PlanFileContents {
  readonly path: string
  readonly id: string
  readonly contents: Uint8Array
}

/**
 * @riviere-role data-access-storage
 * The directory with a subdirectory for the plan of every epic.
 */
export class PlanDirectory {
  constructor(private readonly plansDirectory: string) {}

  readPlan(epicSlug: string): Promise<readonly PlanFileContents[]> {
    return Promise.all(
      readDirectoryFiles(path.join(this.plansDirectory, epicSlug)).map(async (file) => ({
        ...file,
        id: await gitBlobIdOf(file.contents),
      })),
    )
  }

  repositoryPathOfPlan(epicSlug: string): string {
    return `${repositoryPathOf(this.plansDirectory)}/${epicSlug}`
  }
}
