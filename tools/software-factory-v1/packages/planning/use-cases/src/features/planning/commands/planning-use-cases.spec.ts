import { InvalidStageTransitionError } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  AcknowledgeAgentEdit,
  CommentThreadListLoader,
  CreateCommentThread,
  CreateEpic,
  DuplicateEpicError,
  EpicListLoader,
  EpicNotFoundError,
  EpicRepository,
  EpicRevisionConflictError,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
  ListCommentThreads,
  ListEpics,
  MarkCommentThreadRead,
  PlanningDocumentLoader,
  PlanningDocumentMissingError,
  ReadPlanningDocument,
  RecordAgentEdit,
  ReopenCommentThread,
  ReplyToCommentThread,
  ResolveCommentThread,
  TransitionEpicStage,
  WritePlanningDocument,
  type PlanningStorageClient,
} from '../../../index'

function must<T>(value: T | null | undefined, label: string): T {
  if (value === undefined || value === null) {
    throw new RangeError(`Missing test value: ${label}`)
  }
  return value
}

function setupPlanningStack() {
  const storage = new InMemoryPlanningStorageClient()
  const epics = new EpicRepository(storage)
  const listLoader = new EpicListLoader(storage)
  const workspaceLoader = new EpicWorkspaceLoader(storage)
  const documentLoader = new PlanningDocumentLoader(storage)
  const threadLoader = new CommentThreadListLoader(storage)
  return { storage, epics, listLoader, workspaceLoader, documentLoader, threadLoader }
}

describe('planning commands via EpicRepository', () => {
  it('creates epics, writes documents, and manages inline comment threads', async () => {
    const { epics, listLoader, documentLoader, threadLoader } = setupPlanningStack()

    const created = await new CreateEpic(epics, listLoader).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })
    const initialPrd = await new ReadPlanningDocument(documentLoader).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
    })
    const saved = await new WritePlanningDocument(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      markdown: 'Keep cache deterministic across CI runs.',
      expectedRevision: initialPrd.document.revision,
      status: 'draft',
      nowIso: '2026-11-29T10:01:00.000Z',
    })
    const createdThread = await new CreateCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      anchor: {
        quote: 'deterministic across CI',
        prefix: 'Keep cache ',
        suffix: ' runs.',
        headingPath: '## Cache',
      },
      body: 'Confirm cache key.',
      threadId: 'T-99',
      messageId: 'm-99',
      nowIso: '2026-11-29T10:02:00.000Z',
    })
    await new ReplyToCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
      author: 'agent',
      body: 'Key uses SHA-256.',
      messageId: 'm-100',
      nowIso: '2026-11-29T10:03:00.000Z',
    })
    await new ResolveCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
      nowIso: '2026-11-29T10:04:00.000Z',
    })
    const reopened = await new ReopenCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
      nowIso: '2026-11-29T10:05:00.000Z',
    })
    const listedThreads = await new ListCommentThreads(threadLoader).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      status: 'open',
    })

    expect(saved.document.status).toBe('draft')
    expect(reopened.thread.status).toBe('open')
    expect(listedThreads.threads).toHaveLength(1)
  })

  it('marks a thread read through the aggregate and stores the newest message as the read mark', async () => {
    const { epics, listLoader, workspaceLoader } = setupPlanningStack()

    const created = await new CreateEpic(epics, listLoader).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })
    const createdThread = await new CreateCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      anchor: {
        quote: 'deterministic across CI',
        prefix: 'Keep cache ',
        suffix: ' runs.',
        headingPath: '## Cache',
      },
      body: 'Confirm cache key.',
      threadId: 'T-99',
      messageId: 'm-99',
      nowIso: '2026-11-29T10:02:00.000Z',
    })
    await new ReplyToCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
      author: 'agent',
      body: 'Key uses SHA-256.',
      messageId: 'm-100',
      nowIso: '2026-11-29T10:03:00.000Z',
    })

    const marked = await new MarkCommentThreadRead(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
    })
    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({
      epicSlug: created.epic.slug,
    })

    expect(marked.thread.lastReadMessageId).toBe('m-100')
    expect(workspace.threads[0]?.lastReadMessageId).toBe('m-100')
  })

  it('leaves the stored read mark alone when the thread is already read to its newest message', async () => {
    const { epics, listLoader } = setupPlanningStack()

    const created = await new CreateEpic(epics, listLoader).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })
    const createdThread = await new CreateCommentThread(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      anchor: {
        quote: 'deterministic across CI',
        prefix: 'Keep cache ',
        suffix: ' runs.',
        headingPath: '## Cache',
      },
      body: 'Confirm cache key.',
      threadId: 'T-99',
      messageId: 'm-99',
      nowIso: '2026-11-29T10:02:00.000Z',
    })
    await new MarkCommentThreadRead(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
    })

    const markedAgain = await new MarkCommentThreadRead(epics).execute({
      epicSlug: created.epic.slug,
      threadId: createdThread.thread.id,
    })

    expect(markedAgain.thread.lastReadMessageId).toBe('m-99')
  })

  it('records and acknowledges agent edits, transitions stages, and loads workspaces', async () => {
    const { epics, listLoader, workspaceLoader } = setupPlanningStack()

    const created = await new CreateEpic(epics, listLoader).execute({
      title: 'Role Cache Engine',
      summary: 'Speeds up incremental AST checks.',
      nowIso: '2026-11-29T10:00:00.000Z',
    })
    const edit = await new RecordAgentEdit(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'prd',
      kind: 'applied',
      summary: 'Documented cache key',
      noticeId: 'E-99',
      nowIso: '2026-11-29T10:06:00.000Z',
    })
    const acked = await new AcknowledgeAgentEdit(epics).execute({
      epicSlug: created.epic.slug,
      noticeId: edit.notice.id,
    })
    await new WritePlanningDocument(epics).execute({
      epicSlug: created.epic.slug,
      docType: 'problem-definition',
      markdown: '# Problem Definition\n\nWho: maintainers running two repositories.\n',
      expectedRevision: must(
        created.documents.find((document) => document.docType === 'problem-definition'),
        'the problem definition of a new epic',
      ).revision,
      status: 'draft',
      nowIso: '2026-11-29T10:06:30.000Z',
    })
    await new TransitionEpicStage(epics).execute({
      epicSlug: created.epic.slug,
      action: 'approve-draft',
      nowIso: '2026-11-29T10:07:00.000Z',
    })
    const setStageResult = await new TransitionEpicStage(epics).execute({
      epicSlug: created.epic.slug,
      action: 'set-stage',
      targetStage: 'prd',
      nowIso: '2026-11-29T10:08:00.000Z',
    })
    const workspace = await new GetEpicWorkspace(workspaceLoader).execute({
      epicSlug: created.epic.slug,
    })
    const activeEpics = await new ListEpics(listLoader).execute({ archiveState: 'active' })

    expect(acked.notice.acknowledged).toBe(true)
    expect(setStageResult.epic.stage).toBe('prd')
    expect(workspace.documents).toHaveLength(6)
    expect(activeEpics.epics.some((item) => item.slug === created.epic.slug)).toBe(true)
  })

  it('supports default IDs, default timestamps, explicit slug/code, shipping, and query filters', async () => {
    const { epics, listLoader, documentLoader, threadLoader } = setupPlanningStack()

    const explicit = await new CreateEpic(epics, listLoader).execute({
      title: 'Zero Code',
      summary: 'Custom code and slug.',
      slug: 'custom-slug',
      code: 'EP-88',
    })
    const initialDoc = await new ReadPlanningDocument(documentLoader).execute({
      epicSlug: explicit.epic.slug,
      docType: 'prd',
    })
    await new WritePlanningDocument(epics).execute({
      epicSlug: explicit.epic.slug,
      docType: 'prd',
      markdown: 'Custom timestamp markdown.',
      expectedRevision: initialDoc.document.revision,
    })
    await new CreateCommentThread(epics).execute({
      epicSlug: explicit.epic.slug,
      docType: 'prd',
      anchor: { quote: 'Custom', prefix: '', suffix: '', headingPath: '# H' },
      body: 'Default ids thread',
    })
    await new ReplyToCommentThread(epics).execute({
      epicSlug: explicit.epic.slug,
      threadId: 'T-01',
      author: 'human',
      body: 'Follow-up',
    })
    await new ResolveCommentThread(epics).execute({
      epicSlug: explicit.epic.slug,
      threadId: 'T-01',
    })
    await new ReopenCommentThread(epics).execute({
      epicSlug: explicit.epic.slug,
      threadId: 'T-01',
    })
    await new RecordAgentEdit(epics).execute({
      epicSlug: explicit.epic.slug,
      docType: 'prd',
      kind: 'proposed',
      summary: 'Default id notice',
    })
    const prdWithEdits = await new ReadPlanningDocument(documentLoader).execute({
      epicSlug: explicit.epic.slug,
      docType: 'prd',
    })
    const shipped = await new TransitionEpicStage(epics).execute({
      epicSlug: 'role-check-incremental-cache',
      action: 'ship',
    })
    const allEpics = await new ListEpics(listLoader).execute({})
    const allThreads = await new ListCommentThreads(threadLoader).execute({})

    expect(shipped.epic.archiveState).toBe('shipped')
    expect(prdWithEdits.agentEdits).toHaveLength(1)
    expect(allEpics.epics.some((epic) => epic.code === 'EP-88')).toBe(true)
    expect(allThreads.threads.length).toBeGreaterThanOrEqual(2)
  })

  it('rejects duplicate epics and missing epic targets', async () => {
    const { epics, listLoader, workspaceLoader, documentLoader } = setupPlanningStack()

    await new CreateEpic(epics, listLoader).execute({
      title: 'Unique Epic',
      summary: 'First',
      slug: 'unique-epic',
    })
    await expect(
      new CreateEpic(epics, listLoader).execute({
        title: 'Unique Epic',
        summary: 'Duplicate',
        slug: 'unique-epic',
      }),
    ).rejects.toThrow(DuplicateEpicError)

    await expect(epics.loadBySlug('missing-epic')).rejects.toThrow(EpicNotFoundError)
    await expect(
      new GetEpicWorkspace(workspaceLoader).execute({ epicSlug: 'missing-epic' }),
    ).rejects.toThrow(EpicNotFoundError)
    await expect(
      new ReadPlanningDocument(documentLoader).execute({
        epicSlug: 'missing-epic',
        docType: 'prd',
      }),
    ).rejects.toThrow(EpicNotFoundError)
  })

  it('rejects missing document target in PlanningDocumentLoader', async () => {
    const { storage, epics, listLoader, documentLoader } = setupPlanningStack()

    await new CreateEpic(epics, listLoader).execute({
      title: 'Unique Epic Two',
      summary: 'First',
      slug: 'unique-epic-two',
    })
    const uniqueRecord = must(await storage.getEpicRecord('unique-epic-two'), 'unique epic record')
    await storage.saveEpicRecord({
      epic: uniqueRecord.epic,
      documents: [],
      threads: [],
      agentEdits: [],
      questions: [],
      agentRequests: [],
    })
    await expect(
      new ReadPlanningDocument(documentLoader).execute({
        epicSlug: 'unique-epic-two',
        docType: 'prd',
      }),
    ).rejects.toThrow(PlanningDocumentMissingError)
  })

  it('detects concurrent repository conflicts and rethrows unexpected storage errors', async () => {
    const { epics } = setupPlanningStack()

    await expect(
      new TransitionEpicStage(epics).execute({
        epicSlug: 'software-factory-ux',
        action: 'set-stage',
      }),
    ).rejects.toThrow(InvalidStageTransitionError)

    const concurrentA = await epics.loadBySlug('software-factory-ux')
    const concurrentB = await epics.loadBySlug('software-factory-ux')
    const initialRev = must(
      concurrentA.toDocumentSnapshots().find((doc) => doc.docType === 'prd'),
      'initial prd',
    ).revision

    concurrentA.writeDocument({
      docType: 'prd',
      markdown: '# Writer A wins',
      expectedRevision: initialRev,
      nowIso: '2026-11-29T10:10:00.000Z',
    })
    await epics.save(concurrentA)

    concurrentB.writeDocument({
      docType: 'prd',
      markdown: '# Writer B stale',
      expectedRevision: initialRev,
      nowIso: '2026-11-29T10:11:00.000Z',
    })
    await expect(epics.save(concurrentB)).rejects.toThrow(EpicRevisionConflictError)

    const failingStorage: PlanningStorageClient = {
      listEpicRecords: () => Promise.resolve([]),
      getEpicRecord: () => Promise.resolve(null),
      saveEpicRecord: () => Promise.reject(new RangeError('Disk IO failure')),
    }
    const failingRepo = new EpicRepository(failingStorage)
    await expect(failingRepo.saveNew(concurrentA)).rejects.toThrow(RangeError)
    await expect(failingRepo.save(concurrentA)).rejects.toThrow(RangeError)
  })
})
