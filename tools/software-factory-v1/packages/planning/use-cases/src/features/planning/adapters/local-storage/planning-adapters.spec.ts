import { describe, expect, it } from 'vitest'
import {
  CreateEpic,
  InMemoryPlanningAdapter,
  LocalStoragePlanningAdapter,
  type KeyValueStorage,
} from '../../../../index'

function createFakeStorage(initial?: Readonly<Record<string, string>>): KeyValueStorage {
  const map = new Map<string, string>(Object.entries(initial ?? {}))
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value)
    },
    removeItem: (key) => {
      map.delete(key)
    },
  }
}

describe('Planning adapters', () => {
  it('supports InMemoryPlanningAdapter read, conflict, not-found, and thread/edit ops', async () => {
    const adapter = new InMemoryPlanningAdapter()
    const doc = await adapter.readDocument('software-factory-ux', 'prd')
    const conflict = await adapter.writeDocument({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# X',
      expectedRevision: 'wrong',
      nextRevision: 'next',
      updatedAt: '2026-11-28T12:00:00.000Z',
    })
    const missing = await adapter.writeDocument({
      epicSlug: 'missing',
      docType: 'prd',
      markdown: '# X',
      expectedRevision: 'wrong',
      nextRevision: 'next',
      updatedAt: '2026-11-28T12:00:00.000Z',
    })
    const saved = await adapter.writeDocument({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# Updated',
      expectedRevision: doc?.revision ?? 'missing-rev',
      nextRevision: 'next-rev',
      updatedAt: '2026-11-28T12:00:00.000Z',
    })

    expect(conflict.status).toBe('conflict')
    expect(missing.status).toBe('not-found')
    expect(saved.status).toBe('saved')
  })

  it('seeds empty storage with canonical fixtures on construction', async () => {
    const emptyStorage = createFakeStorage()
    const freshAdapter = new LocalStoragePlanningAdapter(emptyStorage)
    expect(await freshAdapter.listEpics()).toHaveLength(9)
  })

  it('seeds, persists, handles invalid JSON, and resets LocalStoragePlanningAdapter', async () => {
    const storage = createFakeStorage({ 'sf-v1:planning': '42' })
    const adapter = new LocalStoragePlanningAdapter(storage)
    const epics = await adapter.listEpics()
    const doc = await adapter.readDocument('software-factory-ux', 'prd')
    await new CreateEpic(adapter).execute({ title: 'Created Via Local', summary: 'Summary.' })

    expect(epics).toHaveLength(9)
    expect(doc?.docType).toBe('prd')

    await adapter.saveEpic({
      slug: 'new-local',
      code: 'EP-99',
      title: 'New Local',
      summary: 'Summary',
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T12:00:00.000Z',
    })
    expect((await adapter.getEpic('new-local'))?.code).toBe('EP-99')

    adapter.resetToFixtures()
    expect(await adapter.getEpic('new-local')).toBeNull()
  })

  it('handles LocalStoragePlanningAdapter write conflicts, missing docs, threads, and edits', async () => {
    const storage = createFakeStorage({
      'sf-v1:planning': JSON.stringify({
        epics: ['bad'],
        documents: [],
        threads: [],
        agentEdits: [],
      }),
    })
    const adapter = new LocalStoragePlanningAdapter(storage)
    const doc = await adapter.readDocument('software-factory-ux', 'prd')
    const conflict = await adapter.writeDocument({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# X',
      expectedRevision: 'stale',
      nextRevision: 'next',
      updatedAt: '2026-11-28T12:00:00.000Z',
    })
    const missing = await adapter.writeDocument({
      epicSlug: 'unknown',
      docType: 'prd',
      markdown: '# X',
      expectedRevision: 'stale',
      nextRevision: 'next',
      updatedAt: '2026-11-28T12:00:00.000Z',
    })
    const saved = await adapter.writeDocument({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# Local Updated',
      expectedRevision: doc?.revision ?? 'missing-rev',
      nextRevision: 'new-rev',
      updatedAt: '2026-11-28T12:00:00.000Z',
    })

    expect(conflict.status).toBe('conflict')
    expect(missing.status).toBe('not-found')
    expect(saved.status).toBe('saved')
    expect(await adapter.readDocument('unknown', 'prd')).toBeNull()
  })

  it('saves and filters threads and agent edits in LocalStoragePlanningAdapter', async () => {
    const storage = createFakeStorage({
      'sf-v1:planning': JSON.stringify({
        epics: [],
        documents: 'not-array',
        threads: [],
        agentEdits: [],
      }),
    })
    const adapter = new LocalStoragePlanningAdapter(storage)
    await adapter.saveThread({
      id: 'T-99',
      epicSlug: 'software-factory-ux',
      docType: 'architecture',
      anchor: { quote: 'q', prefix: '', suffix: '', headingPath: 'h' },
      anchorState: 'attached',
      status: 'open',
      messages: [],
      createdAt: '2026-11-28T12:00:00.000Z',
      updatedAt: '2026-11-28T12:00:00.000Z',
    })
    await adapter.saveAgentEdit({
      id: 'E-99',
      epicSlug: 'software-factory-ux',
      docType: 'architecture',
      kind: 'applied',
      summary: 'Saved edit.',
      createdAt: '2026-11-28T12:00:00.000Z',
      acknowledged: false,
    })

    expect(await adapter.listThreads('software-factory-ux', 'architecture')).toHaveLength(1)
    expect(await adapter.listThreads('software-factory-ux')).toHaveLength(3)
    expect(await adapter.listAgentEdits('software-factory-ux', 'architecture')).toHaveLength(1)
    expect(await adapter.listAgentEdits('software-factory-ux')).toHaveLength(2)
  })
})
