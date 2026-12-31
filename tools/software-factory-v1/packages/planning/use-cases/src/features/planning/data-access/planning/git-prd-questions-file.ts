import {
  parsePlanningStageQuestions,
  PLANNING_STAGES,
  type PlanningStage,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { join } from 'node:path'
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import {
  listFilesystemDirectory,
  requireFilesystemTextFileWithTimestamp,
  type FilesystemEntry,
} from '../../../../infra/external-clients/node-fs/node-fs-client'
import type { FilesystemFileChange } from '../../../../infra/external-clients/node-fs/node-fs-file-set'
import { GitPrdFileContentError } from './git-prd-file-content-error'

const QUESTIONS_DIRECTORY_NAME = 'questions'
const QUESTIONS_FILE_EXTENSION = '.yml'

function resolveQuestionsDirectoryPath(directoryPath: string): string {
  return join(directoryPath, QUESTIONS_DIRECTORY_NAME)
}

function questionsFileRelativePath(stage: PlanningStage): string {
  return join(QUESTIONS_DIRECTORY_NAME, `${stage}${QUESTIONS_FILE_EXTENSION}`)
}

function parseYamlFile(filePath: string, content: string): unknown {
  try {
    return parseYaml(content)
  } catch (error) {
    throw new GitPrdFileContentError(
      filePath,
      `the questions file is not valid YAML: ${String(error)}`,
    )
  }
}

function parseQuestionsFile(filePath: string, content: string): PlanningStageQuestions {
  const parsed = parsePlanningStageQuestions(parseYamlFile(filePath, content))
  if (!parsed.success) {
    throw new GitPrdFileContentError(
      filePath,
      `the questions file is invalid: ${parsed.issues.join('; ')}`,
    )
  }
  return parsed.data
}

function isQuestionsFileName(fileName: string): boolean {
  return fileName.endsWith(QUESTIONS_FILE_EXTENSION)
}

function resolveStageOfFile(fileName: string): PlanningStage | undefined {
  const stage = fileName.slice(0, -QUESTIONS_FILE_EXTENSION.length)
  return PLANNING_STAGES.find((candidate) => candidate === stage)
}

function compareByStageOrder(
  first: PlanningStageQuestions,
  second: PlanningStageQuestions,
): number {
  return PLANNING_STAGES.indexOf(first.stage) - PLANNING_STAGES.indexOf(second.stage)
}

/** @riviere-role data-access-storage */
export async function readGitPrdQuestionsFiles(
  directoryPath: string,
): Promise<readonly PlanningStageQuestions[]> {
  const questionsDirectoryPath = resolveQuestionsDirectoryPath(directoryPath)
  const questions: PlanningStageQuestions[] = []
  for (const entry of await listFilesystemDirectory(questionsDirectoryPath)) {
    if (entry.isDirectory || !isQuestionsFileName(entry.name)) {
      continue
    }
    const stage = resolveStageOfFile(entry.name)
    if (stage === undefined) {
      continue
    }
    const filePath = join(questionsDirectoryPath, entry.name)
    const file = await requireFilesystemTextFileWithTimestamp(filePath)
    const parsed = parseQuestionsFile(filePath, file.content)
    if (parsed.stage !== stage) {
      throw new GitPrdFileContentError(
        filePath,
        `the file is named after the stage '${stage}' but it holds the stage '${parsed.stage}'`,
      )
    }
    questions.push(parsed)
  }
  return questions.sort(compareByStageOrder)
}

function questionsFileContent(stageQuestions: PlanningStageQuestions): string {
  return stringifyYaml(
    {
      epicSlug: stageQuestions.epicSlug,
      stage: stageQuestions.stage,
      updatedAt: stageQuestions.updatedAt,
      ...(stageQuestions.firstAttempt === undefined
        ? {}
        : {
            firstAttempt: {
              title: stageQuestions.firstAttempt.title,
              lines: [...stageQuestions.firstAttempt.lines],
            },
          }),
      questions: stageQuestions.questions.map((question) => ({ ...question })),
    },
    { lineWidth: 0 },
  )
}

function listQuestionsFileStages(entries: readonly FilesystemEntry[]): readonly PlanningStage[] {
  const stages: PlanningStage[] = []
  for (const entry of entries) {
    if (entry.isDirectory || !isQuestionsFileName(entry.name)) {
      continue
    }
    const stage = resolveStageOfFile(entry.name)
    if (stage !== undefined) {
      stages.push(stage)
    }
  }
  return stages
}

/**
 * @riviere-role data-access-storage
 * Every questions file the epic keeps, and the removal of the files of the stages it no longer has
 * questions for.
 */
export async function gitPrdQuestionsFileChanges(
  directoryPath: string,
  questions: readonly PlanningStageQuestions[],
): Promise<readonly FilesystemFileChange[]> {
  const entries = await listFilesystemDirectory(resolveQuestionsDirectoryPath(directoryPath))
  const keptStages = questions.map((stageQuestions) => stageQuestions.stage)
  const retiredStages = listQuestionsFileStages(entries).filter(
    (stage) => !keptStages.includes(stage),
  )
  return [
    ...questions.map((stageQuestions) => ({
      relativePath: questionsFileRelativePath(stageQuestions.stage),
      content: questionsFileContent(stageQuestions),
    })),
    ...retiredStages.map((stage) => ({
      relativePath: questionsFileRelativePath(stage),
      content: null,
    })),
  ]
}
