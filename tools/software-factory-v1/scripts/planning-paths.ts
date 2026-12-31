import { existsSync, readdirSync } from 'node:fs'
import path from 'node:path'
import {
  PLANNING_DOCUMENT_TYPES,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { resolveGitPrdMarkdownFileName } from '@software-factory/planning-use-cases/node'

/**
 * A path the stage files mention by name, like `prdPath`, and where it is in this repository.
 * @riviere-role main
 */
export interface PlanningPath {
  readonly name: string
  readonly path: string
}

const DOCUMENT_PATH_NAMES: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'problemDefinitionPath',
  'solution-exploration': 'solutionExplorationPath',
  prd: 'prdPath',
  architecture: 'architecturePath',
  dogfooding: 'dogfoodingPath',
  delivery: 'deliveryPath',
}

const PROJECT_MEMORY_PATHS: readonly PlanningPath[] = [
  { name: 'projectMemoryInstructionsPath', path: 'project-memory/AGENTS.md' },
  { name: 'projectMemoryReadmePath', path: 'project-memory/README.md' },
  { name: 'projectMemoryPrioritiesPath', path: 'project-memory/priorities.md' },
  { name: 'projectMemoryIdeasPath', path: 'project-memory/ideas' },
  {
    name: 'projectMemoryArchitectureInstructionsPath',
    path: 'project-memory/architecture/AGENTS.md',
  },
  { name: 'projectMemoryArchitectureReadmePath', path: 'project-memory/architecture/README.md' },
  {
    name: 'projectMemoryArchitectureMemoriesPath',
    path: 'project-memory/architecture/memories',
  },
]

/**
 * The paths the stage files mention, for one epic: its planning documents that are written and the
 * project memory of the repository, when it has one.
 * @riviere-role main
 */
export function planningPathsOf(input: {
  readonly artifactsDirectory: string
  readonly epicSlug: string
  readonly repositoryRoot: string
}): readonly PlanningPath[] {
  const epicDirectory = path.join(input.artifactsDirectory, input.epicSlug)
  const fileNames = existsSync(epicDirectory) ? readdirSync(epicDirectory) : []
  const documents = PLANNING_DOCUMENT_TYPES.flatMap((documentType) => {
    const fileName = resolveGitPrdMarkdownFileName(documentType, fileNames)
    return fileName === null
      ? []
      : [
          {
            name: DOCUMENT_PATH_NAMES[documentType],
            path: path.relative(input.repositoryRoot, path.join(epicDirectory, fileName)),
          },
        ]
  })
  return [
    ...documents,
    ...PROJECT_MEMORY_PATHS.filter((memory) =>
      existsSync(path.join(input.repositoryRoot, memory.path)),
    ),
  ]
}
