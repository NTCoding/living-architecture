import { cp, readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createArtifactsDirectory, openGitPrdArtifacts } from './__fixtures__/git-prd-artifacts'
import { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'
import { InMemoryPlanningStorageClient } from './in-memory-planning-storage-client'
import { computeEpicRecordRevision, type StoredEpicRecord } from './planning-storage-client'

const EPIC_SLUG = 'riviere-extraction-workflows-v1'

const REPOSITORY_EPIC_DIRECTORY = resolve(
  process.cwd(),
  '../../../artifacts/planning/PRDs',
  EPIC_SLUG,
)

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing planning fixture: ${label}`)
  }
  return value
}

async function canonicalEpicRecord(): Promise<StoredEpicRecord> {
  return must(await new InMemoryPlanningStorageClient().getEpicRecord(EPIC_SLUG), EPIC_SLUG)
}

interface SavedRepositoryEpic {
  readonly artifactsDirectory: string
  readonly original: StoredEpicRecord
  readonly saved: StoredEpicRecord
}

async function saveACopyOfTheRepositoryEpic(): Promise<SavedRepositoryEpic> {
  const { artifactsDirectory, client } = await openGitPrdArtifacts()
  await cp(REPOSITORY_EPIC_DIRECTORY, join(artifactsDirectory, EPIC_SLUG), { recursive: true })
  const original = must(await client.getEpicRecord(EPIC_SLUG), 'repository epic')
  await client.saveEpicRecord(original, {
    kind: 'update-existing',
    expectedEpicRevision: computeEpicRecordRevision(original),
    expectedDocumentRevisions: new Map(),
  })
  return {
    artifactsDirectory,
    original,
    saved: must(await client.getEpicRecord(EPIC_SLUG), 'saved repository epic'),
  }
}

describe('GitFilesystemPlanningStorageClient', () => {
  it('writes an epic to nine entries of the folder called after its slug', async () => {
    const { artifactsDirectory, client } = await openGitPrdArtifacts()

    await client.saveEpicRecord(await canonicalEpicRecord(), { kind: 'create-new' })

    expect(await readdir(join(artifactsDirectory, EPIC_SLUG))).toHaveLength(9)
  })

  it('returns the epic it saved unchanged', async () => {
    const { client } = await openGitPrdArtifacts()
    const record = await canonicalEpicRecord()

    await client.saveEpicRecord(record, { kind: 'create-new' })

    expect(await client.getEpicRecord(EPIC_SLUG)).toStrictEqual(record)
  })

  it('lists the epic it saved unchanged', async () => {
    const { client } = await openGitPrdArtifacts()
    const record = await canonicalEpicRecord()

    await client.saveEpicRecord(record, { kind: 'create-new' })

    expect(await client.listEpicRecords()).toStrictEqual([record])
  })

  it('returns null for an epic that does not exist', async () => {
    const { client } = await openGitPrdArtifacts()

    expect(await client.getEpicRecord('absent-epic')).toBeNull()
  })

  it('lists no epics when the artifacts directory does not exist', async () => {
    const artifactsDirectory = join(await createArtifactsDirectory(), 'missing')
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })

    expect(await client.listEpicRecords()).toStrictEqual([])
  })

  it('reads the six planning documents of an epic in this repository', async () => {
    const { original } = await saveACopyOfTheRepositoryEpic()

    expect(original.documents).toHaveLength(6)
  })

  it('leaves the documents of an epic in this repository unchanged when it saves the epic', async () => {
    const { original, saved } = await saveACopyOfTheRepositoryEpic()

    expect(saved.documents).toStrictEqual(original.documents)
  })

  it('leaves the metadata of an epic in this repository unchanged when it saves the epic', async () => {
    const { original, saved } = await saveACopyOfTheRepositoryEpic()

    expect(saved.epic).toStrictEqual(original.epic)
  })

  it('writes the markdown of a document to its file unchanged', async () => {
    const { artifactsDirectory, original } = await saveACopyOfTheRepositoryEpic()

    expect(await readFile(join(artifactsDirectory, EPIC_SLUG, 'PRD.md'), 'utf8')).toBe(
      must(
        original.documents.find((document) => document.docType === 'prd'),
        'prd document',
      ).markdown,
    )
  })

  it('keeps the uppercase legacy file names instead of adding a second copy', async () => {
    const { artifactsDirectory, client } = await openGitPrdArtifacts({
      'legacy-case/PRD.md': '# PRD: Legacy Case\n\nBody.\n',
      'legacy-case/ARCH.md': '# ARCH: Legacy Case\n\nBody.\n',
    })
    const record = must(await client.getEpicRecord('legacy-case'), 'legacy case record')

    await client.saveEpicRecord(record, {
      kind: 'update-existing',
      expectedEpicRevision: computeEpicRecordRevision(record),
      expectedDocumentRevisions: new Map(),
    })

    const markdownFileNames = (await readdir(join(artifactsDirectory, 'legacy-case')))
      .filter((fileName) => fileName.endsWith('.md'))
      .toSorted((first, second) => first.localeCompare(second))
    expect(markdownFileNames).toStrictEqual(['ARCH.md', 'PRD.md'])
  })
})
