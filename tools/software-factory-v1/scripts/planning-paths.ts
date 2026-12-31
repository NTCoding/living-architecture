import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import {
  PLANNING_DOCUMENT_TYPES,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { resolveGitPrdMarkdownFileName } from '@software-factory/planning-use-cases/node'

/**
 * A planning document of an epic, and where its file is in this repository.
 * @riviere-role main
 */
export interface PlanningPath {
  readonly documentType: PlanningDocumentType
  readonly path: string
}

/**
 * The paths of the planning documents that are written for one epic, so the agent can refer to them
 * and give them to a subagent.
 * @riviere-role main
 */
export function planningPathsOf(input: {
  readonly artifactsDirectory: string
  readonly epicSlug: string
  readonly repositoryRoot: string
}): readonly PlanningPath[] {
  const epicDirectory = path.join(input.artifactsDirectory, input.epicSlug)
  const fileNames = existsSync(epicDirectory) ? readdirSync(epicDirectory) : []
  return PLANNING_DOCUMENT_TYPES.flatMap((documentType) => {
    const fileName = resolveGitPrdMarkdownFileName(documentType, fileNames)
    return fileName === null
      ? []
      : [
          {
            documentType,
            path: path.relative(input.repositoryRoot, path.join(epicDirectory, fileName)),
          },
        ]
  })
}
