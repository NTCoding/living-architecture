import path from 'node:path'
import { gitBlobIdOf } from '../../../../infra/external-clients/github-cli/git-blob-id'
import {
  readDirectoryFiles,
  repositoryPathOf,
  repositoryRootOf,
} from '../../../../infra/external-clients/node-fs/directory-files-client'

const IDEA_DIRECTORY = /project-memory\/ideas\/[a-z0-9-]+(?=\/)/gu
const DOCUMENT = /\.md$/u

/** @riviere-role data-access-model */
export interface PlanFileContents {
  /** Where the file is in the repository. */
  readonly path: string
  readonly id: string
  readonly contents: Uint8Array
}

/** @riviere-role data-access-model */
export interface PlanContents {
  /** Where the files are in the repository. The directory of the epic is the first one. */
  readonly directories: readonly string[]
  readonly files: readonly PlanFileContents[]
}

/**
 * @riviere-role data-access-storage
 * The directory with a subdirectory for the plan of every epic. A plan also has the ideas that its
 * documents mention, because an idea that was put off for later would get lost without them.
 */
export class PlanDirectory {
  constructor(private readonly plansDirectory: string) {}

  async readPlan(epicSlug: string): Promise<PlanContents> {
    const epicDirectory = `${repositoryPathOf(this.plansDirectory)}/${epicSlug}`
    const epicFiles = await this.readFiles(epicDirectory)
    const ideas = await Promise.all(
      ideaDirectoriesIn(epicFiles).map(async (directory) => ({
        directory,
        files: await this.readFiles(directory),
      })),
    )
    const written = ideas.filter((idea) => idea.files.length > 0)
    return {
      directories: [epicDirectory, ...written.map((idea) => idea.directory)],
      files: [...epicFiles, ...written.flatMap((idea) => idea.files)],
    }
  }

  private readFiles(directory: string): Promise<readonly PlanFileContents[]> {
    return Promise.all(
      readDirectoryFiles(path.join(repositoryRootOf(this.plansDirectory), directory)).map(
        async (file) => ({
          path: `${directory}/${file.path}`,
          id: await gitBlobIdOf(file.contents),
          contents: file.contents,
        }),
      ),
    )
  }
}

function ideaDirectoriesIn(files: readonly PlanFileContents[]): readonly string[] {
  const mentioned = files
    .filter((file) => DOCUMENT.test(file.path))
    .flatMap((file) => new TextDecoder().decode(file.contents).match(IDEA_DIRECTORY) ?? [])
  return [...new Set(mentioned)]
}
