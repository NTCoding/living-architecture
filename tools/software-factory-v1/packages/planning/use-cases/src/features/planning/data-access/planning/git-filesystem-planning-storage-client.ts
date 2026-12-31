import {
  DocumentRevision,
  PLANNING_DOCUMENT_TYPES,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { join } from 'node:path'
import {
  readGitPrdAgentRequestsFile,
  gitPrdAgentRequestsFileChange,
} from './git-prd-agent-requests-file'
import {
  filesystemPathExists,
  listFilesystemDirectory,
  requireFilesystemTextFileWithTimestamp,
} from '../../../../infra/external-clients/node-fs/node-fs-client'
import {
  withFilesystemDirectoryLock,
  type DirectoryLockLocation,
} from '../../../../infra/external-clients/node-fs/node-fs-directory-lock'
import {
  readFilesystemFileSet,
  replaceFilesystemFileSet,
  restoreInterruptedFilesystemFileSet,
  type FilesystemFileSet,
} from '../../../../infra/external-clients/node-fs/node-fs-file-set'
import {
  buildGitPrdLegacyRecord,
  readGitPrdMarkdownHeading,
  readGitPrdMarkdownSummary,
} from './git-prd-legacy-record'
import {
  isGitPrdLegacyDirectoryName,
  isGitPrdMarkdownFileName,
  listGitPrdLegacyDirectoryNames,
  resolveGitPrdCanonicalMarkdownFileName,
  resolveGitPrdMarkdownFileName,
  slugifyGitPrdFileName,
} from './git-prd-layout'
import { readGitPrdMarkerFile, gitPrdMarkerFileChange } from './git-prd-marker-file'
import { gitPrdQuestionsFileChanges, readGitPrdQuestionsFiles } from './git-prd-questions-file'
import { gitPrdThreadsFileChange, readGitPrdThreadsFile } from './git-prd-threads-file'
import {
  computeEpicRecordRevision,
  StorageDuplicateEpicError,
  StorageRevisionConflictError,
  type PlanningStorageClient,
  type SaveEpicRecordMode,
  type StoredEpicRecord,
} from './planning-storage-client'

/** @riviere-role data-access-model */
export interface GitPrdStorageOptions {
  readonly artifactsDirectory: string
}

interface GitPrdLegacyFile {
  readonly slug: string
  readonly directoryName: string
  readonly markdown: string
  readonly updatedAt: string
}

interface GitPrdLoadedDocument {
  readonly snapshot: PlanningDocumentSnapshot
}

const FALLBACK_TIMESTAMP = '1970-01-01T00:00:00.000Z'

function epicCodeForPosition(position: number): string {
  return `EP-${String(position + 1)}`
}

function latestDocumentTimestamp(documents: readonly GitPrdLoadedDocument[]): string | null {
  const timestamps = documents.map((document) => document.snapshot.updatedAt)
  const firstTimestamp = timestamps.at(0)
  if (firstTimestamp === undefined) {
    return null
  }
  return timestamps.reduce(
    (latest, current) => (current > latest ? current : latest),
    firstTimestamp,
  )
}

function firstDocumentTitle(documents: readonly GitPrdLoadedDocument[]): string | null {
  const firstDocument = documents.at(0)
  return firstDocument === undefined ? null : firstDocument.snapshot.title
}

function assertGitPrdDocumentRevisions(
  existing: StoredEpicRecord,
  expectedRevisions: ReadonlyMap<PlanningDocumentType, string>,
): void {
  for (const [docType, expectedRevision] of expectedRevisions.entries()) {
    const currentDocument = existing.documents.find((document) => document.docType === docType)
    if (currentDocument !== undefined && currentDocument.revision !== expectedRevision) {
      throw new StorageRevisionConflictError(expectedRevision, currentDocument.revision)
    }
  }
}

function buildEpicSnapshot(input: {
  readonly slug: string
  readonly fallbackCode: string
  readonly marker: Awaited<ReturnType<typeof readGitPrdMarkerFile>>
  readonly documents: readonly GitPrdLoadedDocument[]
}): EpicSnapshot {
  const { slug, fallbackCode, marker, documents } = input
  const fallbackTitle = firstDocumentTitle(documents) ?? slug
  const fallbackUpdatedAt = latestDocumentTimestamp(documents) ?? FALLBACK_TIMESTAMP
  const baseSnapshot: EpicSnapshot = {
    slug,
    code: fallbackCode,
    title: fallbackTitle,
    summary: readSummary(marker, documents, fallbackTitle),
    stage: 'problem-definition',
    archiveState: 'active',
    githubIssueNumbers: [],
    updatedAt: fallbackUpdatedAt,
  }
  if (marker === null) {
    return baseSnapshot
  }
  return {
    ...baseSnapshot,
    code: marker.code ?? baseSnapshot.code,
    title: marker.title ?? baseSnapshot.title,
    stage: marker.stage ?? baseSnapshot.stage,
    archiveState: marker.archiveState ?? baseSnapshot.archiveState,
    githubIssueNumbers: marker.githubIssueNumbers,
    updatedAt: marker.updatedAt ?? baseSnapshot.updatedAt,
    ...(marker.githubMilestone === undefined ? {} : { githubMilestone: marker.githubMilestone }),
  }
}

function readSummary(
  marker: Awaited<ReturnType<typeof readGitPrdMarkerFile>>,
  documents: readonly GitPrdLoadedDocument[],
  fallbackTitle: string,
): string {
  if (marker?.summary !== undefined) {
    return marker.summary
  }
  const firstDocument = documents.at(0)
  if (firstDocument === undefined) {
    return fallbackTitle
  }
  return readGitPrdMarkdownSummary(firstDocument.snapshot.markdown)
}

function listFileNames(
  entries: readonly { readonly name: string; readonly isDirectory: boolean }[],
): readonly string[] {
  return entries.filter((entry) => !entry.isDirectory).map((entry) => entry.name)
}

/** @riviere-role data-access-storage */
export class GitFilesystemPlanningStorageClient implements PlanningStorageClient {
  private readonly writeQueues = new Map<string, Promise<void>>()

  constructor(private readonly options: GitPrdStorageOptions) {}

  async listEpicRecords(): Promise<readonly StoredEpicRecord[]> {
    const directoryEntries = await listFilesystemDirectory(this.options.artifactsDirectory)
    const epicDirectoryNames = directoryEntries
      .filter(
        (entry) =>
          entry.isDirectory &&
          !isGitPrdLegacyDirectoryName(entry.name) &&
          !entry.name.startsWith('.'),
      )
      .map((entry) => entry.name)
    const legacyFiles = await this.listLegacyFiles()
    const epicSlugs = [
      ...new Set([...epicDirectoryNames, ...legacyFiles.map((file) => file.slug)]),
    ].sort((first, second) => first.localeCompare(second))
    const epicDirectoryNameSet = new Set(epicDirectoryNames)
    const records = await Promise.all(
      epicSlugs.map((slug, position) =>
        readFilesystemFileSet({
          fileSet: this.epicFileSetOf(slug),
          read: () =>
            this.readRecordForSlug(
              slug,
              epicCodeForPosition(position),
              legacyFiles,
              epicDirectoryNameSet,
            ),
          waitForChangeInProgress: () => this.settleSaveInProgress(slug),
        }),
      ),
    )
    return records.filter((record) => record !== null)
  }

  async getEpicRecord(slug: string): Promise<StoredEpicRecord | null> {
    const records = await this.listEpicRecords()
    return records.find((record) => record.epic.slug === slug) ?? null
  }

  async saveEpicRecord(record: StoredEpicRecord, mode: SaveEpicRecordMode): Promise<void> {
    const fileSet = this.epicFileSetOf(record.epic.slug)
    return this.enqueueWrite(record.epic.slug, () =>
      withFilesystemDirectoryLock(this.epicLockOf(record.epic.slug), async () => {
        await restoreInterruptedFilesystemFileSet(fileSet)
        await this.saveLockedEpicRecord(record, mode, fileSet)
      }),
    )
  }

  private epicFileSetOf(slug: string): FilesystemFileSet {
    return {
      directoryPath: join(this.options.artifactsDirectory, slug),
      journalPath: join(this.options.artifactsDirectory, `.${slug}.epic.undo.json`),
    }
  }

  private epicLockOf(slug: string): DirectoryLockLocation {
    return { lockDirectory: this.options.artifactsDirectory, lockFileName: `.${slug}.epic.lock` }
  }

  /**
   * Waits for a save that is still running. A save whose process stopped halfway is undone instead,
   * so the epic is read as it was before that save.
   */
  private settleSaveInProgress(slug: string): Promise<void> {
    return withFilesystemDirectoryLock(this.epicLockOf(slug), () =>
      restoreInterruptedFilesystemFileSet(this.epicFileSetOf(slug)),
    )
  }

  private enqueueWrite(slug: string, operation: () => Promise<void>): Promise<void> {
    const prior = this.writeQueues.get(slug) ?? Promise.resolve()
    const current = prior.then(operation)
    const queued = current.then(
      () => undefined,
      () => undefined,
    )
    this.writeQueues.set(slug, queued)
    return current.finally(() => {
      if (this.writeQueues.get(slug) === queued) {
        this.writeQueues.delete(slug)
      }
    })
  }

  private async saveLockedEpicRecord(
    record: StoredEpicRecord,
    mode: SaveEpicRecordMode,
    fileSet: FilesystemFileSet,
  ): Promise<void> {
    const { directoryPath } = fileSet
    const existing = await this.getEpicRecord(record.epic.slug)
    if (mode.kind === 'create-new' && existing !== null) {
      throw new StorageDuplicateEpicError(record.epic.slug)
    }
    if (mode.kind === 'update-existing' && existing !== null) {
      const actualRevision = computeEpicRecordRevision(existing)
      if (actualRevision !== mode.expectedEpicRevision) {
        throw new StorageRevisionConflictError(mode.expectedEpicRevision, actualRevision)
      }
      assertGitPrdDocumentRevisions(existing, mode.expectedDocumentRevisions)
    }
    const existingFileNames = listFileNames(await listFilesystemDirectory(directoryPath))
    const documentFiles = record.documents.map((document) => ({
      document,
      fileName:
        resolveGitPrdMarkdownFileName(document.docType, existingFileNames) ??
        resolveGitPrdCanonicalMarkdownFileName(document.docType),
    }))
    const existingMarker = await readGitPrdMarkerFile(directoryPath, record.epic.slug)
    await replaceFilesystemFileSet(fileSet, [
      ...documentFiles.map(({ document, fileName }) => ({
        relativePath: fileName,
        content: document.markdown,
      })),
      gitPrdThreadsFileChange({ threads: record.threads, agentEdits: record.agentEdits }),
      ...(await gitPrdQuestionsFileChanges(directoryPath, record.questions)),
      gitPrdAgentRequestsFileChange(record.agentRequests),
      gitPrdMarkerFileChange({
        slug: record.epic.slug,
        code: record.epic.code,
        title: record.epic.title,
        summary: record.epic.summary,
        stage: record.epic.stage,
        archiveState: record.epic.archiveState,
        updatedAt: record.epic.updatedAt,
        githubMilestone: record.epic.githubMilestone,
        githubIssueNumbers: record.epic.githubIssueNumbers,
        documents: documentFiles.map(({ document, fileName }) => ({
          docType: document.docType,
          fileName,
          title: document.title,
          status: document.status,
          updatedAt: document.updatedAt,
        })),
        unknownFields: existingMarker?.unknownFields ?? {},
      }),
    ])
  }

  private async readRecordForSlug(
    slug: string,
    code: string,
    legacyFiles: readonly GitPrdLegacyFile[],
    epicDirectoryNames: ReadonlySet<string>,
  ): Promise<StoredEpicRecord | null> {
    const legacyFile = epicDirectoryNames.has(slug)
      ? undefined
      : legacyFiles.find((file) => file.slug === slug)
    if (legacyFile === undefined) {
      return this.readDirectoryRecord(slug, code)
    }
    return buildGitPrdLegacyRecord({
      slug,
      code,
      directoryName: legacyFile.directoryName,
      markdown: legacyFile.markdown,
      updatedAt: legacyFile.updatedAt,
    })
  }

  private async listLegacyFiles(): Promise<readonly GitPrdLegacyFile[]> {
    const legacyFiles: GitPrdLegacyFile[] = []
    for (const directoryName of listGitPrdLegacyDirectoryNames()) {
      const directoryPath = join(this.options.artifactsDirectory, directoryName)
      for (const entry of await listFilesystemDirectory(directoryPath)) {
        if (entry.isDirectory || !isGitPrdMarkdownFileName(entry.name)) {
          continue
        }
        const filePath = join(directoryPath, entry.name)
        const file = await requireFilesystemTextFileWithTimestamp(filePath)
        legacyFiles.push({
          slug: slugifyGitPrdFileName(entry.name),
          directoryName,
          markdown: file.content,
          updatedAt: file.updatedAt,
        })
      }
    }
    return legacyFiles
  }

  /**
   * The epic in its own directory, or null when the save that created the directory was undone.
   */
  private async readDirectoryRecord(
    slug: string,
    fallbackCode: string,
  ): Promise<StoredEpicRecord | null> {
    const directoryPath = join(this.options.artifactsDirectory, slug)
    if (!filesystemPathExists(directoryPath)) {
      return null
    }
    const fileNames = listFileNames(await listFilesystemDirectory(directoryPath))
    const marker = await readGitPrdMarkerFile(directoryPath, slug)
    const documents = await this.readDocuments(directoryPath, slug, fileNames, marker)
    const threadsFile = await readGitPrdThreadsFile(directoryPath)
    const questions = await readGitPrdQuestionsFiles(directoryPath)
    const agentRequests = await readGitPrdAgentRequestsFile(directoryPath)
    const epic = buildEpicSnapshot({ slug, fallbackCode, marker, documents })
    return {
      epic,
      documents: documents.map((document) => document.snapshot),
      threads: threadsFile.threads,
      agentEdits: threadsFile.agentEdits,
      questions,
      agentRequests,
    }
  }

  private async readDocuments(
    directoryPath: string,
    slug: string,
    fileNames: readonly string[],
    marker: Awaited<ReturnType<typeof readGitPrdMarkerFile>>,
  ): Promise<readonly GitPrdLoadedDocument[]> {
    const loadedDocuments: GitPrdLoadedDocument[] = []
    for (const docType of PLANNING_DOCUMENT_TYPES) {
      const fileName = resolveGitPrdMarkdownFileName(docType, fileNames)
      if (fileName === null) {
        continue
      }
      const filePath = join(directoryPath, fileName)
      const file = await requireFilesystemTextFileWithTimestamp(filePath)
      const markerDocument = marker?.documents.find((document) => document.docType === docType)
      loadedDocuments.push({
        snapshot: {
          epicSlug: slug,
          docType,
          title: markerDocument?.title ?? readGitPrdMarkdownHeading(file.content) ?? docType,
          markdown: file.content,
          revision: DocumentRevision.fromContent(file.content).toString(),
          status: markerDocument?.status ?? 'draft',
          updatedAt: markerDocument?.updatedAt ?? file.updatedAt,
        },
      })
    }
    return loadedDocuments
  }
}

/** @riviere-role data-access-storage */
export function resolveGitPrdArtifactsDirectory(
  environment: Readonly<Record<string, string | undefined>>,
): string {
  const configured = environment['FACTORY_ARTIFACTS_DIR']
  if (configured !== undefined && configured.trim().length > 0) {
    return configured
  }
  return join(process.cwd(), 'tools', 'software-factory-v1', 'artifacts', 'planning', 'PRDs')
}
