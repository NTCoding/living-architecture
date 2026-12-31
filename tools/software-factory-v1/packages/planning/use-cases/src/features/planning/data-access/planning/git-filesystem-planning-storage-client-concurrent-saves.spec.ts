import { describe, expect, it } from 'vitest'
import { openGitPrdArtifacts } from './__fixtures__/git-prd-artifacts'
import type { GitFilesystemPlanningStorageClient } from './git-filesystem-planning-storage-client'
import { InMemoryPlanningStorageClient } from './in-memory-planning-storage-client'
import {
  computeEpicRecordRevision,
  StorageEpicCodeTakenError,
  StorageRevisionConflictError,
  type StoredEpicRecord,
} from './planning-storage-client'

const EPIC_SLUG = 'software-factory-ux'

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing planning fixture: ${label}`)
  }
  return value
}

interface TwoConcurrentSaves {
  readonly client: GitFilesystemPlanningStorageClient
  readonly results: readonly PromiseSettledResult<unknown>[]
}

async function saveTwoChangesOfTheSameRevision(): Promise<TwoConcurrentSaves> {
  const { client } = await openGitPrdArtifacts()
  const record = must(await new InMemoryPlanningStorageClient().getEpicRecord(EPIC_SLUG), EPIC_SLUG)
  await client.saveEpicRecord(record, { kind: 'create-new' })
  const loaded = must(await client.getEpicRecord(EPIC_SLUG), 'loaded epic')
  const updateOfTheLoadedRevision = {
    kind: 'update-existing',
    expectedEpicRevision: computeEpicRecordRevision(loaded),
    expectedDocumentRevisions: new Map(),
  } as const
  const withThreadResolved: StoredEpicRecord = {
    ...loaded,
    threads: loaded.threads.map((thread) =>
      thread.id === 'T-01' ? { ...thread, status: 'resolved' } : thread,
    ),
  }
  const withAnswersSent: StoredEpicRecord = {
    ...loaded,
    agentRequests: [...loaded.agentRequests, { job: 'answers-sent', stage: 'prd' }],
  }

  const results = await Promise.allSettled([
    client.saveEpicRecord(withThreadResolved, updateOfTheLoadedRevision),
    client.saveEpicRecord(withAnswersSent, updateOfTheLoadedRevision),
  ])
  return { client, results }
}

async function saveTwoNewEpicsWithTheSameCode(): Promise<readonly PromiseSettledResult<unknown>[]> {
  const { client } = await openGitPrdArtifacts()
  const first = must(await new InMemoryPlanningStorageClient().getEpicRecord(EPIC_SLUG), EPIC_SLUG)
  const second: StoredEpicRecord = {
    epic: { ...first.epic, slug: 'same-code-epic' },
    documents: [],
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests: [],
  }

  return Promise.allSettled([
    client.saveEpicRecord(first, { kind: 'create-new' }),
    client.saveEpicRecord(second, { kind: 'create-new' }),
  ])
}

describe('GitFilesystemPlanningStorageClient concurrent saves', () => {
  it('accepts one of two saves that change the same revision of an epic', async () => {
    const { results } = await saveTwoChangesOfTheSameRevision()

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  })

  it('rejects the other save with StorageRevisionConflictError', async () => {
    const { results } = await saveTwoChangesOfTheSameRevision()

    const rejected = results.filter((result) => result.status === 'rejected')
    expect(rejected).toHaveLength(1)
    expect(rejected[0]?.reason).toBeInstanceOf(StorageRevisionConflictError)
  })

  it('keeps the change of the save it accepted', async () => {
    const { client } = await saveTwoChangesOfTheSameRevision()

    const reloaded = await client.getEpicRecord(EPIC_SLUG)
    expect(reloaded?.threads.find((thread) => thread.id === 'T-01')?.status).toBe('resolved')
  })

  it('accepts one of two new epics that have the same code', async () => {
    const results = await saveTwoNewEpicsWithTheSameCode()

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  })

  it('rejects the other new epic with StorageEpicCodeTakenError', async () => {
    const results = await saveTwoNewEpicsWithTheSameCode()

    expect(results.find((result) => result.status === 'rejected')?.reason).toBeInstanceOf(
      StorageEpicCodeTakenError,
    )
  })
})
