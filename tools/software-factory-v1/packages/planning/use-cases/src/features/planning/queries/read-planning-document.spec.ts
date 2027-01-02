import { describe, expect, it } from 'vitest'
import {
  CreateCommentThread,
  CreateEpic,
  EpicNotFoundError,
  EpicRepository,
  InMemoryPlanningStorageClient,
  PlanningDocumentLoader,
  PlanningDocumentMissingError,
  ReadPlanningDocument,
  RecordAgentEdit,
  computeEpicRecordRevision,
} from '../../../index'

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing test value: ${label}`)
  }
  return value
}

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    storage,
    epics: new EpicRepository(storage),
    documentLoader: new PlanningDocumentLoader(storage),
  }
}

async function readThePrdOfACommentedEpic() {
  const { epics, documentLoader } = setupStack()
  const created = await new CreateEpic(epics).execute({
    title: 'Zero Code',
    summary: 'Custom code.',
    slug: 'custom-slug',
    code: 'EP-88',
  })
  await new CreateCommentThread(epics).execute({
    epicSlug: created.epic.slug,
    docType: 'prd',
    anchor: { quote: 'Custom', prefix: '', suffix: '', headingPath: '# H' },
    body: 'Check scope',
  })
  await new RecordAgentEdit(epics).execute({
    epicSlug: created.epic.slug,
    docType: 'prd',
    kind: 'proposed',
    summary: 'Default id notice',
  })
  return new ReadPlanningDocument(documentLoader).execute({
    epicSlug: created.epic.slug,
    docType: 'prd',
  })
}

describe('ReadPlanningDocument', () => {
  it('returns the document of the type it is asked for', async () => {
    const { document } = await readThePrdOfACommentedEpic()

    expect(document.docType).toBe('prd')
  })

  it('returns the comment threads of the document', async () => {
    const { threads } = await readThePrdOfACommentedEpic()

    expect(threads.map((thread) => thread.messages[0]?.body)).toStrictEqual(['Check scope'])
  })

  it('returns the agent edits of the document', async () => {
    const { agentEdits } = await readThePrdOfACommentedEpic()

    expect(agentEdits.map((notice) => notice.summary)).toStrictEqual(['Default id notice'])
  })

  it('throws EpicNotFoundError for an epic that does not exist', async () => {
    const { documentLoader } = setupStack()

    await expect(
      new ReadPlanningDocument(documentLoader).execute({
        epicSlug: 'missing-epic',
        docType: 'prd',
      }),
    ).rejects.toThrow(EpicNotFoundError)
  })

  it('throws PlanningDocumentMissingError for a document the epic does not have', async () => {
    const { storage, epics, documentLoader } = setupStack()

    await new CreateEpic(epics).execute({
      title: 'Unique Epic Two',
      summary: 'First',
      slug: 'unique-epic-two',
    })
    const uniqueRecord = must(await storage.getEpicRecord('unique-epic-two'), 'unique epic record')
    await storage.saveEpicRecord(
      {
        epic: uniqueRecord.epic,
        documents: [],
        threads: [],
        agentEdits: [],
        questions: [],
        agentRequests: [],
      },
      {
        kind: 'update-existing',
        expectedEpicRevision: computeEpicRecordRevision(uniqueRecord),
        expectedDocumentRevisions: new Map(),
      },
    )

    await expect(
      new ReadPlanningDocument(documentLoader).execute({
        epicSlug: 'unique-epic-two',
        docType: 'prd',
      }),
    ).rejects.toThrow(PlanningDocumentMissingError)
  })
})
