import { DocumentRevision } from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { createCanonicalPlanningFixtures } from './canonical-planning-fixtures'
import { InMemoryPlanningStorageClient } from './in-memory-planning-storage-client'
import { LocalStoragePlanningStorageClient } from './local-storage-planning-storage-client'
import { StorageDuplicateEpicError, StorageRevisionConflictError } from './planning-storage-client'
import type { KeyValueStorage } from './storage-port'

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

describe('planning storage external clients', () => {
  it('supports CRUD, duplicate detection, and optimistic revision check in InMemoryPlanningStorageClient', async () => {
    const client = new InMemoryPlanningStorageClient()
    const records = await client.listEpicRecords()
    const first = must(records[0], 'first record')
    const doc = must(first.documents[0], 'first doc')

    expect(records.length).toBeGreaterThanOrEqual(5)
    expect(await client.getEpicRecord('missing-slug')).toBeNull()
    await expect(client.saveEpicRecord(first, { isNew: true })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
    await expect(
      client.saveEpicRecord(first, {
        expectedDocumentRevisions: new Map([[doc.docType, 'wrong-revision']]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
  })

  it('reads the agent requests a seed holds for each epic', async () => {
    const seed = createCanonicalPlanningFixtures()
    const client = new InMemoryPlanningStorageClient({
      ...seed,
      agentRequests: {
        'eclair-filters': [{ job: 'answers-sent', stage: 'architecture-drafting' }],
      },
    })

    expect((await client.getEpicRecord('eclair-filters'))?.agentRequests).toStrictEqual([
      { job: 'answers-sent', stage: 'architecture-drafting' },
    ])
    expect((await client.getEpicRecord('software-factory-ux'))?.agentRequests).toStrictEqual([])
  })

  it('seeds, reloads, resets, and handles invalid storage payloads in LocalStoragePlanningStorageClient', async () => {
    const kv = createMemoryKeyValueStorage()
    kv.setItem('sf-v1:planning', JSON.stringify({ epics: 'corrupt' }))
    const recoveredClient = new LocalStoragePlanningStorageClient(kv)
    const canonical = createCanonicalPlanningFixtures()

    expect(await recoveredClient.listEpicRecords()).toHaveLength(canonical.epics.length)

    kv.setItem('sf-v1:planning', '"not-an-object"')
    const stringFallbackClient = new LocalStoragePlanningStorageClient(kv)
    expect(await stringFallbackClient.listEpicRecords()).toHaveLength(canonical.epics.length)

    kv.setItem(
      'sf-v1:planning',
      JSON.stringify({ epics: [{ bad: true }], documents: [], threads: [], agentEdits: [] }),
    )
    const itemFallbackClient = new LocalStoragePlanningStorageClient(kv)
    expect(await itemFallbackClient.getEpicRecord('missing-slug')).toBeNull()
  })

  it('keeps the agent requests of an epic across a save and a reload', async () => {
    const kv = createMemoryKeyValueStorage()
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'seeded first')

    await client.saveEpicRecord({
      ...first,
      agentRequests: [{ job: 'answers-sent', stage: 'prd-drafting' }],
    })

    const reloaded = await client.getEpicRecord(first.epic.slug)
    expect(reloaded?.agentRequests).toStrictEqual([{ job: 'answers-sent', stage: 'prd-drafting' }])
  })

  it('falls back to the canonical fixtures when the stored agent requests are unreadable', async () => {
    const kv = createMemoryKeyValueStorage()
    const canonical = createCanonicalPlanningFixtures()
    const unreadableAgentRequests = [
      null,
      [],
      { 'eclair-filters': [{ job: 'sing-a-song', stage: 'prd-drafting' }] },
    ]

    for (const agentRequests of unreadableAgentRequests) {
      kv.setItem('sf-v1:planning', JSON.stringify({ ...canonical, agentRequests }))

      const client = new LocalStoragePlanningStorageClient(kv)

      expect(await client.listEpicRecords()).toHaveLength(canonical.epics.length)
    }
  })

  it('persists document revisions and resets canonical fixtures in LocalStoragePlanningStorageClient', async () => {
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
      { expectedDocumentRevisions: new Map([[prdDoc.docType, prdDoc.revision]]) },
    )
    const reloaded = await client.getEpicRecord(first.epic.slug)
    expect(reloaded?.documents[0]?.markdown).toBe('# Local Storage Edited')

    client.resetToFixtures()
    const resetRecord = await client.getEpicRecord(first.epic.slug)
    expect(resetRecord?.documents[0]?.revision).toBe(prdDoc.revision)
  })

  it('rejects duplicate inserts, non-object storage strings, and revision conflicts in LocalStoragePlanningStorageClient', async () => {
    const kv = createMemoryKeyValueStorage()
    kv.setItem('sf-v1:planning', 'null')
    const client = new LocalStoragePlanningStorageClient(kv)
    const first = must((await client.listEpicRecords())[0], 'first record')
    const doc = must(first.documents[0], 'first doc')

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
    const emptyClient = new LocalStoragePlanningStorageClient(kv)
    expect(await emptyClient.listEpicRecords()).toHaveLength(0)

    await expect(client.saveEpicRecord(first)).resolves.toBeUndefined()
    await expect(client.saveEpicRecord(first, { isNew: true })).rejects.toThrow(
      StorageDuplicateEpicError,
    )
    await expect(
      client.saveEpicRecord(first, {
        expectedDocumentRevisions: new Map([[doc.docType, 'stale-revision']]),
      }),
    ).rejects.toThrow(StorageRevisionConflictError)
  })
})
