import { DocumentRevision } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import type { KeyValueStorage } from '../../../../infra/external-clients/browser-storage/key-value-storage'
import { createCanonicalPlanningFixtures } from './canonical-planning-fixtures'
import { LocalStoragePlanningStorageClient } from './local-storage-planning-storage-client'
import {
  computeEpicRecordRevision,
  StorageDuplicateEpicError,
  StorageRevisionConflictError,
} from './planning-storage-client'

function must<T>(value: T | undefined, label: string): T {
  if (value === undefined) {
    throw new RangeError(`Missing test fixture: ${label}`)
  }
  return value
}

function createMemoryKeyValueStorage(): KeyValueStorage {
  const dataMap = new Map<string, string>()
  return {
    getItem: (key) => dataMap.get(key) ?? null,
    setItem: (key, value) => {
      dataMap.set(key, value)
    },
    removeItem: (key) => {
      dataMap.delete(key)
    },
  }
}

describe('LocalStoragePlanningStorageClient', () => {
  it('falls back to canonical fixtures when stored snapshot JSON has invalid schema', async () => {
    const kv = createMemoryKeyValueStorage()
    const canonical = createCanonicalPlanningFixtures()

    kv.setItem('sf-v1:planning', JSON.stringify({ epics: 'corrupt' }))
    expect(await new LocalStoragePlanningStorageClient(kv).listEpicRecords()).toHaveLength(
      canonical.epics.length,
    )

    kv.setItem('sf-v1:planning', '"not-an-object"')
    expect(await new LocalStoragePlanningStorageClient(kv).listEpicRecords()).toHaveLength(
      canonical.epics.length,
    )

    kv.setItem(
      'sf-v1:planning',
      JSON.stringify({ epics: [{ bad: true }], documents: [], threads: [], agentEdits: [] }),
    )
    expect(await new LocalStoragePlanningStorageClient(kv).getEpicRecord('missing-slug')).toBeNull()
  })

  it('persists agent requests on save across client reloads', async () => {
    const kv = createMemoryKeyValueStorage()
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'seeded first')

    await client.saveEpicRecord(
      {
        ...first,
        agentRequests: [{ job: 'answers-sent', stage: 'prd' }],
      },
      {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(first),
        expectedDocumentRevisions: new Map(),
      },
    )

    const reloaded = await client.getEpicRecord(first.epic.slug)
    expect(reloaded?.agentRequests).toStrictEqual([{ job: 'answers-sent', stage: 'prd' }])
  })

  it('falls back to canonical fixtures when stored agentRequests are unreadable', async () => {
    const kv = createMemoryKeyValueStorage()
    const canonical = createCanonicalPlanningFixtures()
    const unreadableAgentRequests = [
      null,
      [],
      { 'eclair-filters': [{ job: 'sing-a-song', stage: 'prd' }] },
    ]

    for (const agentRequests of unreadableAgentRequests) {
      kv.setItem('sf-v1:planning', JSON.stringify({ ...canonical, agentRequests }))

      const client = new LocalStoragePlanningStorageClient(kv)

      expect(await client.listEpicRecords()).toHaveLength(canonical.epics.length)
    }
  })

  it('persists updated document revisions across reloads', async () => {
    const kv = createMemoryKeyValueStorage()
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'seeded first')
    const prdDoc = must(first.documents[0], 'prd doc')
    const updatedDoc = {
      ...prdDoc,
      markdown: '# Local Storage Edited',
      revision: DocumentRevision.fromContent('# Local Storage Edited').toString(),
    }

    await client.saveEpicRecord(
      {
        ...first,
        documents: [updatedDoc, ...first.documents.slice(1)],
      },
      {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(first),
        expectedDocumentRevisions: new Map([[prdDoc.docType, prdDoc.revision]]),
      },
    )

    const reloaded = await client.getEpicRecord(first.epic.slug)
    expect(reloaded?.documents[0]?.markdown).toBe('# Local Storage Edited')
  })

  it('restores canonical fixtures when resetToFixtures is called', async () => {
    const kv = createMemoryKeyValueStorage()
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'seeded first')
    const prdDoc = must(first.documents[0], 'prd doc')
    const updatedDoc = {
      ...prdDoc,
      markdown: '# Local Storage Edited',
      revision: DocumentRevision.fromContent('# Local Storage Edited').toString(),
    }

    await client.saveEpicRecord(
      {
        ...first,
        documents: [updatedDoc, ...first.documents.slice(1)],
      },
      {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(first),
        expectedDocumentRevisions: new Map([[prdDoc.docType, prdDoc.revision]]),
      },
    )
    client.resetToFixtures()

    const resetRecord = await client.getEpicRecord(first.epic.slug)
    expect(resetRecord?.documents[0]?.revision).toBe(prdDoc.revision)
  })

  it('returns an empty list when empty valid storage state is persisted', async () => {
    const kv = createMemoryKeyValueStorage()
    kv.setItem(
      'sf-v1:planning',
      JSON.stringify({
        epics: [],
        documents: [],
        threads: [],
        agentEdits: [],
        questions: [],
        agentRequests: {},
      }),
    )

    expect(await new LocalStoragePlanningStorageClient(kv).listEpicRecords()).toHaveLength(0)
  })

  it('throws StorageDuplicateEpicError on create-new for an existing slug', async () => {
    const kv = createMemoryKeyValueStorage()
    kv.setItem('sf-v1:planning', 'null')
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'first record')

    await expect(
      client.saveEpicRecord(first, {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(first),
        expectedDocumentRevisions: new Map(),
      }),
    ).resolves.toBeUndefined()
    await expect(client.saveEpicRecord(first, { kind: 'create-new' })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
  })

  it('throws StorageRevisionConflictError when expectedDocumentRevisions is stale', async () => {
    const kv = createMemoryKeyValueStorage()
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'first record')
    const doc = must(first.documents[0], 'first doc')

    await expect(
      client.saveEpicRecord(first, {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(first),
        expectedDocumentRevisions: new Map([[doc.docType, 'stale-revision']]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
  })

  it('throws StorageRevisionConflictError when expectedEpicRevision is stale', async () => {
    const kv = createMemoryKeyValueStorage()
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'first record')
    const doc = must(first.documents[0], 'first doc')

    await expect(
      client.saveEpicRecord(first, {
        kind: 'update-existing',
        expectedEpicRevision: 'stale-epic-revision',
        expectedDocumentRevisions: new Map([[doc.docType, doc.revision]]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
  })

  it('writes a record on update-existing when the epic slug is absent from storage', async () => {
    const kv = createMemoryKeyValueStorage()
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'first record')
    kv.setItem(
      'sf-v1:planning',
      JSON.stringify({
        epics: [],
        documents: [],
        threads: [],
        agentEdits: [],
        questions: [],
        agentRequests: {},
      }),
    )

    await client.saveEpicRecord(first, {
      kind: 'update-existing',
      expectedEpicRevision: computeEpicRecordRevision(first),
      expectedDocumentRevisions: new Map(),
    })

    expect(await client.getEpicRecord(first.epic.slug)).toStrictEqual(first)
  })
})
