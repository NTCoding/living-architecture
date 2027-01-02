import {
  ARCHIVE_STATES,
  PLANNING_DOCUMENT_TYPES,
  type ArchiveState,
  type DocumentStatus,
  type PlanningDocumentType,
  type PlanningStage,
} from '@software-factory/planning-published-language'
import { join } from 'node:path'
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml'
import { z } from 'zod'
import { readFilesystemTextFile } from '../../../../infra/external-clients/node-fs/node-fs-client'
import type { FilesystemFileChange } from '../../../../infra/external-clients/node-fs/node-fs-file-set'
import { GitPrdFileContentError } from './git-prd-file-content-error'
import { readStoredDocumentStatus, readStoredPlanningStage } from './git-prd-stored-stage-names'

const MARKER_FILE_NAME = 'marker.yml'

const KNOWN_MARKER_FIELDS = [
  'planningId',
  'code',
  'title',
  'summary',
  'stage',
  'archiveState',
  'updatedAt',
  'githubMilestone',
  'githubIssueNumbers',
  'documents',
] as const

const markerDocumentSchema = z.object({
  file: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  status: z.string().min(1).optional(),
  updatedAt: z.string().optional(),
})

const markerSchema = z.looseObject({
  planningId: z.string().min(1).optional(),
  code: z.string().min(1).optional(),
  title: z.string().optional(),
  summary: z.string().optional(),
  stage: z.string().min(1).optional(),
  archiveState: z.enum(ARCHIVE_STATES).optional(),
  updatedAt: z.string().min(1).optional(),
  githubMilestone: z.string().min(1).optional(),
  githubIssueNumbers: z.array(z.number().int().positive()).optional(),
  documents: z.record(z.string(), markerDocumentSchema).optional(),
})

/** @riviere-role data-access-model */
export interface GitPrdMarkerDocument {
  readonly docType: PlanningDocumentType
  readonly fileName: string
  readonly title: string | undefined
  readonly status: DocumentStatus | undefined
  readonly updatedAt: string | undefined
}

/** @riviere-role data-access-model */
export interface GitPrdMarkerFile {
  readonly slug: string
  readonly code: string | undefined
  readonly title: string | undefined
  readonly summary: string | undefined
  readonly stage: PlanningStage | undefined
  readonly archiveState: ArchiveState | undefined
  readonly updatedAt: string | undefined
  readonly githubMilestone: string | undefined
  readonly githubIssueNumbers: readonly number[]
  readonly documents: readonly GitPrdMarkerDocument[]
  readonly unknownFields: Readonly<Record<string, unknown>>
}

function isKnownMarkerField(fieldName: string): boolean {
  return KNOWN_MARKER_FIELDS.some((knownField) => knownField === fieldName)
}

function readMarkerDocumentStatus(
  filePath: string,
  rawStatus: string | undefined,
): DocumentStatus | undefined {
  if (rawStatus === undefined) {
    return undefined
  }
  const status = readStoredDocumentStatus(rawStatus)
  if (status === undefined) {
    throw new GitPrdFileContentError(filePath, `the marker file names an unknown document status.`)
  }
  return status
}

function parseMarkerDocument(
  filePath: string,
  docType: PlanningDocumentType,
  value: z.infer<typeof markerDocumentSchema>,
): GitPrdMarkerDocument {
  return {
    docType,
    fileName: value.file ?? `${docType}.md`,
    title: value.title,
    status: readMarkerDocumentStatus(filePath, value.status),
    updatedAt: value.updatedAt,
  }
}

function readMarkerStage(
  filePath: string,
  rawStage: string | undefined,
): PlanningStage | undefined {
  if (rawStage === undefined) {
    return undefined
  }
  const stage = readStoredPlanningStage(rawStage)
  if (stage === undefined) {
    throw new GitPrdFileContentError(filePath, 'the marker file names an unknown planning stage.')
  }
  return stage
}

function parseMarkerDocuments(
  filePath: string,
  documents: Readonly<Record<string, z.infer<typeof markerDocumentSchema>>> | undefined,
): readonly GitPrdMarkerDocument[] {
  if (documents === undefined) {
    return []
  }
  const parsedDocuments: GitPrdMarkerDocument[] = []
  for (const [docTypeKey, value] of Object.entries(documents)) {
    const docType = PLANNING_DOCUMENT_TYPES.find((candidate) => candidate === docTypeKey)
    if (docType !== undefined) {
      parsedDocuments.push(parseMarkerDocument(filePath, docType, value))
    }
  }
  return parsedDocuments
}

function parseMarkerYaml(filePath: string, content: string): unknown {
  try {
    return parseYaml(content)
  } catch (error) {
    throw new GitPrdFileContentError(
      filePath,
      `the marker file is not valid YAML: ${String(error)}`,
    )
  }
}

function readMarkerRecord(filePath: string, content: string): z.infer<typeof markerSchema> {
  const result = markerSchema.safeParse(parseMarkerYaml(filePath, content))
  if (!result.success) {
    const issues = result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    throw new GitPrdFileContentError(filePath, `the marker file is invalid: ${issues.join('; ')}`)
  }
  return result.data
}

/** @riviere-role data-access-storage */
export async function readGitPrdMarkerFile(
  directoryPath: string,
  slug: string,
): Promise<GitPrdMarkerFile | null> {
  const filePath = join(directoryPath, MARKER_FILE_NAME)
  const content = await readFilesystemTextFile(filePath)
  if (content === null) {
    return null
  }
  const record = readMarkerRecord(filePath, content)
  const unknownFields = Object.fromEntries(
    Object.entries(record).filter(([fieldName]) => !isKnownMarkerField(fieldName)),
  )
  return {
    slug,
    code: record.code,
    title: record.title,
    summary: record.summary,
    stage: readMarkerStage(filePath, record.stage),
    archiveState: record.archiveState,
    updatedAt: record.updatedAt,
    githubMilestone: record.githubMilestone,
    githubIssueNumbers: record.githubIssueNumbers ?? [],
    documents: parseMarkerDocuments(filePath, record.documents),
    unknownFields,
  }
}

/** @riviere-role data-access-storage */
export function gitPrdMarkerFileChange(marker: GitPrdMarkerFile): FilesystemFileChange {
  const documents = Object.fromEntries(
    marker.documents.map((document) => [
      document.docType,
      {
        file: document.fileName,
        title: document.title,
        status: document.status,
        updatedAt: document.updatedAt,
      },
    ]),
  )
  const markerRecord: Readonly<Record<string, unknown>> = {
    ...marker.unknownFields,
    planningId: marker.slug,
    code: marker.code,
    title: marker.title,
    summary: marker.summary,
    stage: marker.stage,
    archiveState: marker.archiveState,
    updatedAt: marker.updatedAt,
    githubMilestone: marker.githubMilestone,
    githubIssueNumbers: [...marker.githubIssueNumbers],
    documents,
  }
  const definedFields = Object.fromEntries(
    Object.entries(markerRecord).filter(([, value]) => value !== undefined),
  )
  return {
    relativePath: MARKER_FILE_NAME,
    content: stringifyYaml(definedFields, { lineWidth: 0 }),
  }
}
