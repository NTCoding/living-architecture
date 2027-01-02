import { describe, expect, it } from 'vitest'
import {
  AcknowledgeAgentEdit,
  AgentEditListLoader,
  CreateEpic,
  EpicRepository,
  InMemoryPlanningStorageClient,
  ListAgentEdits,
  type ListAgentEditsInput,
  RecordAgentEdit,
} from '../../../index'

const CREATED_AT = '2026-11-29T10:00:00.000Z'

async function storageWithEditsOf2Epics(): Promise<InMemoryPlanningStorageClient> {
  const storage = new InMemoryPlanningStorageClient({
    epics: [],
    documents: [],
    threads: [],
    agentEdits: [],
    questions: [],
    agentRequests: {},
  })
  const epics = new EpicRepository(storage)
  for (const title of ['Role cache', 'Query output']) {
    const { epic } = await new CreateEpic(epics).execute({
      title,
      summary: 'Made for a test.',
      nowIso: CREATED_AT,
    })
    await new RecordAgentEdit(epics).execute({
      epicSlug: epic.slug,
      docType: 'prd',
      kind: 'applied',
      summary: `Changed ${title}`,
      noticeId: `edit-of-${epic.slug}`,
      nowIso: CREATED_AT,
    })
  }
  return storage
}

async function editIdsIn(
  storage: InMemoryPlanningStorageClient,
  input: ListAgentEditsInput,
): Promise<ReadonlySet<string>> {
  const { agentEdits } = await new ListAgentEdits(new AgentEditListLoader(storage)).execute(input)
  return new Set(agentEdits.map((edit) => edit.id))
}

describe('ListAgentEdits', () => {
  it('returns the edits of every epic', async () => {
    const storage = await storageWithEditsOf2Epics()

    expect(await editIdsIn(storage, {})).toStrictEqual(
      new Set(['edit-of-role-cache', 'edit-of-query-output']),
    )
  })

  it('leaves out an edit that the person has read', async () => {
    const storage = await storageWithEditsOf2Epics()
    await new AcknowledgeAgentEdit(new EpicRepository(storage)).execute({
      epicSlug: 'role-cache',
      noticeId: 'edit-of-role-cache',
    })

    expect(await editIdsIn(storage, { acknowledged: false })).toStrictEqual(
      new Set(['edit-of-query-output']),
    )
  })
})
