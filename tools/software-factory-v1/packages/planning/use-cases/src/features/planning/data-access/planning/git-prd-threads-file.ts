import {
  parseAgentEditNoticeSnapshot,
  parseCommentThreadSnapshot,
  type AgentEditNoticeSnapshot,
  type CommentThreadSnapshot,
} from '@software-factory/planning-published-language'
import { join } from 'node:path'
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { z } from 'zod'
import { readFilesystemTextFile } from '../../../../infra/external-clients/node-fs/node-fs-client'
import type { FilesystemFileChange } from '../../../../infra/external-clients/node-fs/node-fs-file-set'
import { GitPrdFileContentError } from './git-prd-file-content-error'

const THREADS_FILE_NAME = 'threads.yml'

const threadsFileSchema = z.looseObject({
  threads: z.array(z.unknown()).optional(),
  agentEdits: z.array(z.unknown()).optional(),
})

/** @riviere-role data-access-model */
export interface GitPrdThreadsFile {
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
}

type ThreadItemParser<T> = (
  value: unknown,
) =>
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] }

function parseThreadItems<T>(
  items: readonly unknown[],
  parser: ThreadItemParser<T>,
  filePath: string,
  itemName: string,
): readonly T[] {
  const parsedItems: T[] = []
  for (const item of items) {
    const parsed = parser(item)
    if (!parsed.success) {
      throw new GitPrdFileContentError(
        filePath,
        `the ${itemName} entry is invalid: ${parsed.issues.join('; ')}`,
      )
    }
    parsedItems.push(parsed.data)
  }
  return parsedItems
}

function parseThreadsYaml(filePath: string, content: string): unknown {
  try {
    return parseYaml(content)
  } catch (error) {
    throw new GitPrdFileContentError(
      filePath,
      `the threads file is not valid YAML: ${String(error)}`,
    )
  }
}

function readThreadsRecord(filePath: string, content: string): z.infer<typeof threadsFileSchema> {
  const result = threadsFileSchema.safeParse(parseThreadsYaml(filePath, content))
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    throw new GitPrdFileContentError(filePath, `the threads file is invalid: ${issues.join('; ')}`)
  }
  return result.data
}

/** @riviere-role data-access-storage */
export async function readGitPrdThreadsFile(directoryPath: string): Promise<GitPrdThreadsFile> {
  const filePath = join(directoryPath, THREADS_FILE_NAME)
  const content = await readFilesystemTextFile(filePath)
  if (content === null) {
    return { threads: [], agentEdits: [] }
  }
  const record = readThreadsRecord(filePath, content)
  return {
    threads: parseThreadItems(record.threads ?? [], parseCommentThreadSnapshot, filePath, 'thread'),
    agentEdits: parseThreadItems(
      record.agentEdits ?? [],
      parseAgentEditNoticeSnapshot,
      filePath,
      'agent edit',
    ),
  }
}

/** @riviere-role data-access-storage */
export function gitPrdThreadsFileChange(threadsFile: GitPrdThreadsFile): FilesystemFileChange {
  return {
    relativePath: THREADS_FILE_NAME,
    content: stringifyYaml(
      {
        threads: threadsFile.threads.map((thread) => ({ ...thread })),
        agentEdits: threadsFile.agentEdits.map((notice) => ({ ...notice })),
      },
      { lineWidth: 0 },
    ),
  }
}
