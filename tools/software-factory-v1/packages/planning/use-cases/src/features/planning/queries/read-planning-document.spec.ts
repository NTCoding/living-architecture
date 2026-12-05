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

describe('ReadPlanningDocument', () => {
  it('returns document snapshot including attached threads alongside agent edits', async () => {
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

    const result = await new ReadPlanningDocument(documentLoader).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
    })

    expect(result.document.docType).toBe('prd')
    expect(result.threads).toHaveLength(1)
    expect(result.agentEdits).toHaveLength(1)
  })

  it('throws EpicNotFoundError when reading a document for a missing epic', async () => {
    const { documentLoader } = setupStack()

    await expect(
      new ReadPlanningDocument(documentLoader).execute({
        epicSlug: 'missing-epic',
        docType: 'prd',
      }),
    ).rejects.toThrow(EpicNotFoundError)
  })

  it('throws PlanningDocumentMissingError when the epic lacks the requested document type', async () => {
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
