import { DocumentRevision } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import type { KeyValueStorage } from '../../../../infra/external-clients/browser-storage/key-value-storage'
import { createCanonicalPlanningFixtures } from './canonical-planning-fixtures'
import { LocalStoragePlanningStorageClient } from './local-storage-planning-storage-client'
import {
  computeEpicRecordRevision,
  StorageDuplicateEpicError,
  StorageMissingEpicError,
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
  const CANONICAL = createCanonicalPlanningFixtures()

  it.each([
    { problem: 'epics that are not a list', stored: { epics: 'corrupt' } },
    { problem: 'text instead of an object', stored: 'not-an-object' },
    {
      problem: 'an epic without the fields of an epic',
      stored: { epics: [{ bad: true }], documents: [], threads: [], agentEdits: [] },
    },
    { problem: 'null as its agent requests', stored: { ...CANONICAL, agentRequests: null } },
    { problem: 'a list as its agent requests', stored: { ...CANONICAL, agentRequests: [] } },
    {
      problem: 'an agent request with an unknown job',
      stored: {
        ...CANONICAL,
        agentRequests: { 'eclair-filters': [{ job: 'sing-a-song', stage: 'prd' }] },
      },
    },
  ])('lists the canonical fixtures when the browser stored $problem', async ({ stored }) => {
    const kv = createMemoryKeyValueStorage()
    kv.setItem('sf-v1:planning', JSON.stringify(stored))

    expect(await new LocalStoragePlanningStorageClient(kv).listEpicRecords()).toHaveLength(
      CANONICAL.epics.length,
    )
  })

  it('returns null for an epic that does not exist', async () => {
    const client = new LocalStoragePlanningStorageClient(createMemoryKeyValueStorage())

    expect(await client.getEpicRecord('missing-slug')).toBeNull()
  })

  it('updates an epic of the canonical fixtures when the browser stored null', async () => {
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
  })

  it('throws StorageDuplicateEpicError when it creates an epic that already exists', async () => {
    const client = new LocalStoragePlanningStorageClient(createMemoryKeyValueStorage())
    const first = must((await client.listEpicRecords())[0], 'first record')

    await expect(client.saveEpicRecord(first, { kind: 'create-new' })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
  })

  it('returns the agent requests it saved', async () => {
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

  it('returns the document text it saved', async () => {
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

  it('returns the canonical document again after resetToFixtures', async () => {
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

  it('lists no epics when the browser stored no epics', async () => {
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

  it('throws StorageRevisionConflictError when the expected document revision is stale', async () => {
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

  it('throws StorageRevisionConflictError when the expected epic revision is stale', async () => {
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

  it('throws StorageMissingEpicError when it updates an epic that is no longer stored', async () => {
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

    await expect(
      client.saveEpicRecord(first, {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(first),
        expectedDocumentRevisions: new Map(),
      }),
    ).rejects.toThrow(StorageMissingEpicError)
  })
})
