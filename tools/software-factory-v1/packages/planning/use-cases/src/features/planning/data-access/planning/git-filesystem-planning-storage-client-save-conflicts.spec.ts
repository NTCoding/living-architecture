import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openGitPrdArtifacts, type GitPrdArtifacts } from './__fixtures__/git-prd-artifacts'
import {
  computeEpicRecordRevision,
  StorageDuplicateEpicError,
  StorageRevisionConflictError,
  type StoredEpicRecord,
} from './planning-storage-client'

const EPIC_SLUG = 'conflicting-epic'

const STALE_REVISION = 'a'.repeat(64)

const EPIC_RECORD: StoredEpicRecord = {
  epic: {
    slug: EPIC_SLUG,
    code: 'EP-9',
    title: 'Epic conflicting-epic',
    summary: 'Summary for conflicting-epic',
    stage: 'prd',
    archiveState: 'active',
    githubIssueNumbers: [101],
    updatedAt: '2026-11-20T10:00:00.000Z',
  },
  documents: [
    {
      epicSlug: EPIC_SLUG,
      docType: 'prd',
      title: 'Product Requirements Document',
      markdown: '# Product Requirements Document: conflicting-epic\n\nScope.\n',
      revision: STALE_REVISION,
      status: 'draft',
      updatedAt: '2026-11-20T10:00:00.000Z',
    },
  ],
  threads: [],
  agentEdits: [],
  questions: [],
  agentRequests: [],
}

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing planning fixture: ${label}`)
  }
  return value
}

async function storeEpic(): Promise<GitPrdArtifacts> {
  const artifacts = await openGitPrdArtifacts()
  await artifacts.client.saveEpicRecord(EPIC_RECORD, { kind: 'create-new' })
  return artifacts
}

async function storeEpicThatIsEditedElsewhere(): Promise<GitPrdArtifacts> {
  const artifacts = await storeEpic()
  await writeFile(
    join(artifacts.artifactsDirectory, EPIC_SLUG, 'prd.md'),
    '# Product Requirements Document\n\nEdited elsewhere.\n',
    'utf8',
  )
  return artifacts
}

function saveTheOriginalEpic({ client }: GitPrdArtifacts): Promise<void> {
  return client.saveEpicRecord(EPIC_RECORD, {
    kind: 'update-existing',
    expectedEpicRevision: computeEpicRecordRevision(EPIC_RECORD),
    expectedDocumentRevisions: new Map([['prd', STALE_REVISION]]),
  })
}

describe('GitFilesystemPlanningStorageClient save conflicts', () => {
  it('throws StorageDuplicateEpicError when it creates an epic that already exists', async () => {
    const { client } = await storeEpic()

    await expect(client.saveEpicRecord(EPIC_RECORD, { kind: 'create-new' })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
  })

  it('throws StorageRevisionConflictError when the epic changed on disk since it was read', async () => {
    const artifacts = await storeEpicThatIsEditedElsewhere()

    await expect(saveTheOriginalEpic(artifacts)).rejects.toThrow(StorageRevisionConflictError)
  })

  it('throws StorageRevisionConflictError when only the expected document revision is stale', async () => {
    const { client } = await storeEpicThatIsEditedElsewhere()
    const stored = must(await client.getEpicRecord(EPIC_SLUG), 'stored epic')

    await expect(
      client.saveEpicRecord(stored, {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(stored),
        expectedDocumentRevisions: new Map([['prd', STALE_REVISION]]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
  })

  it('keeps the document on disk when it refuses a save', async () => {
    const artifacts = await storeEpicThatIsEditedElsewhere()

    await expect(saveTheOriginalEpic(artifacts)).rejects.toThrow(StorageRevisionConflictError)

    expect(
      await readFile(join(artifacts.artifactsDirectory, EPIC_SLUG, 'prd.md'), 'utf8'),
    ).toContain('Edited elsewhere.')
  })

  it.each([
    { expectation: 'only the stored revision', extraRevisions: [] },
    {
      expectation: 'a revision of a document that does not exist yet',
      extraRevisions: [['architecture', 'b'.repeat(64)]],
    },
  ] as const)('accepts a save that expects $expectation', async ({ extraRevisions }) => {
    const { client } = await storeEpic()
    const stored = must(await client.getEpicRecord(EPIC_SLUG), 'stored epic')
    const storedRevision = must(stored.documents.at(0), 'stored prd').revision

    await client.saveEpicRecord(EPIC_RECORD, {
      kind: 'update-existing',
      expectedEpicRevision: computeEpicRecordRevision(stored),
      expectedDocumentRevisions: new Map([['prd', storedRevision], ...extraRevisions]),
    })

    expect((await client.getEpicRecord(EPIC_SLUG))?.documents.at(0)?.revision).toBe(storedRevision)
  })
})
