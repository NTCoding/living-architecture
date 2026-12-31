import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { createCanonicalPlanningFixtures } from './canonical-planning-fixtures'
import { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'
import { InMemoryPlanningStorageClient } from './in-memory-planning-storage-client'
import {
  computeEpicRecordRevision,
  StorageEpicCodeTakenError,
  StorageRevisionConflictError,
  type StoredEpicRecord,
} from './planning-storage-client'
import { EpicRepository } from './epic-repository'
import { EpicRevisionConflictError } from './epic-revision-conflict-error'

const temporaryDirectories: string[] = []

async function createArtifactsDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'sf-epic-concurrency-'))
  temporaryDirectories.push(directory)
  return directory
}

function buildSeedRecord(slug: string): StoredEpicRecord {
  const seed = createCanonicalPlanningFixtures()
  const epic = seed.epics.find((item) => item.slug === slug)
  if (epic === undefined) {
    throw new RangeError(`Missing fixture epic: ${slug}`)
  }
  return {
    epic,
    documents: seed.documents.filter((document) => document.epicSlug === slug),
    threads: seed.threads.filter((thread) => thread.epicSlug === slug),
    agentEdits: seed.agentEdits.filter((notice) => notice.epicSlug === slug),
    questions: seed.questions.filter((questionSet) => questionSet.epicSlug === slug),
    agentRequests: seed.agentRequests[slug] ?? [],
  }
}

function requireLoadedRecord(record: StoredEpicRecord | null): StoredEpicRecord {
  if (record === null) {
    throw new RangeError('Expected seeded epic record to load.')
  }
  return record
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('EpicRepository concurrent updates', () => {
  it('rejects a stale save when another command updated threads after load', async () => {
    const repository = new EpicRepository(new InMemoryPlanningStorageClient())
    const epicA = await repository.loadBySlug('software-factory-ux')
    const epicB = await repository.loadBySlug('software-factory-ux')

    epicA.resolveCommentThread({
      threadId: 'T-01',
      nowIso: '2026-12-01T10:00:00.000Z',
    })
    await repository.save(epicA)

    epicB.addCommentThread({
      docType: 'prd',
      anchor: {
        quote: 'Living CAD',
        prefix: '',
        suffix: '',
        headingPath: '2. Product Decision',
      },
      author: 'human',
      body: 'Concurrent comment',
      threadId: 'T-CONCURRENT',
      messageId: 'm-concurrent',
      nowIso: '2026-12-01T10:00:05.000Z',
    })

    await expect(repository.save(epicB)).rejects.toThrow(EpicRevisionConflictError)
  })
})

describe('GitFilesystemPlanningStorageClient concurrent saves', () => {
  it('rejects a stale concurrent disk save instead of silently overwriting sibling files', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    await client.saveEpicRecord(buildSeedRecord('software-factory-ux'), { kind: 'create-new' })

    const loadedA = requireLoadedRecord(await client.getEpicRecord('software-factory-ux'))
    const loadedB = requireLoadedRecord(await client.getEpicRecord('software-factory-ux'))
    const expectedRevision = computeEpicRecordRevision(loadedA)

    const updatedThreads: StoredEpicRecord = {
      ...loadedA,
      threads: loadedA.threads.map((thread) =>
        thread.id === 'T-01' ? { ...thread, status: 'resolved' } : thread,
      ),
    }
    const updatedRequests: StoredEpicRecord = {
      ...loadedB,
      agentRequests: [...loadedB.agentRequests, { job: 'answers-sent', stage: 'prd' }],
    }

    const results = await Promise.allSettled([
      client.saveEpicRecord(updatedThreads, {
        kind: 'update-existing',
        expectedEpicRevision: expectedRevision,
        expectedDocumentRevisions: new Map(),
      }),
      client.saveEpicRecord(updatedRequests, {
        kind: 'update-existing',
        expectedEpicRevision: expectedRevision,
        expectedDocumentRevisions: new Map(),
      }),
    ])

    const fulfilled = results.filter((result) => result.status === 'fulfilled')
    const rejected = results.filter((result) => result.status === 'rejected')

    expect(fulfilled).toHaveLength(1)
    expect(rejected).toHaveLength(1)
    expect(rejected[0]?.reason).toBeInstanceOf(StorageRevisionConflictError)

    const reloaded = await client.getEpicRecord('software-factory-ux')
    expect(reloaded?.threads.find((thread) => thread.id === 'T-01')?.status).toBe('resolved')
  })

  it('saves only one of two new epics that take the same code at the same moment', async () => {
    const artifactsDirectory = await createArtifactsDirectory()
    const client = new GitFilesystemPlanningStorageClient({ artifactsDirectory })
    const first = buildSeedRecord('software-factory-ux')
    const second: StoredEpicRecord = {
      ...first,
      epic: { ...first.epic, slug: 'same-code-epic' },
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
    }

    const results = await Promise.allSettled([
      client.saveEpicRecord(first, { kind: 'create-new' }),
      client.saveEpicRecord(second, { kind: 'create-new' }),
    ])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.find((result) => result.status === 'rejected')?.reason).toBeInstanceOf(
      StorageEpicCodeTakenError,
    )
  })
})
