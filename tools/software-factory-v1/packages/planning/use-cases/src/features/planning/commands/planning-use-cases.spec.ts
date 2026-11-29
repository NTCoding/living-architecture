import { describe, expect, it } from 'vitest'
import {
  AgentEditNoticeNotFoundError,
  CommentThreadNotFoundError,
  DocumentRevisionConflictError,
  DuplicateEpicError,
  EpicNotFoundError,
  InvalidStageTransitionError,
  PlanningDocument,
  PlanningDocumentNotFoundError,
  type PlanningStorePort,
} from '@software-factory/planning-domain-model'
import {
  AcknowledgeAgentEdit,
  CreateCommentThread,
  CreateEpic,
  GetEpicWorkspace,
  InMemoryPlanningAdapter,
  ListCommentThreads,
  ListEpics,
  ReadPlanningDocument,
  RecordAgentEdit,
  ReopenCommentThread,
  ReplyToCommentThread,
  ResolveCommentThread,
  TransitionEpicStage,
  WritePlanningDocument,
} from '../../../index'

describe('planning queries and commands', () => {
  it('lists active and shipped epics with open thread and unread edit counts', async () => {
    const store = new InMemoryPlanningAdapter()
    const listEpics = new ListEpics(store)

    const all = await listEpics.execute({})
    const active = await listEpics.execute({ archiveState: 'active' })
    const shipped = await listEpics.execute({ archiveState: 'shipped' })
    const ux = active.epics.find((epic) => epic.slug === 'software-factory-ux')

    expect(all.epics).toHaveLength(9)
    expect(active.epics).toHaveLength(6)
    expect(shipped.epics).toHaveLength(3)
    expect(ux?.openThreadCount).toBe(2)
  })

  it('derives activeDocType across solution-exploration and dogfooding stages', async () => {
    const store = InMemoryPlanningAdapter.empty()
    await store.saveEpic({
      slug: 'expl-epic',
      code: 'EP-50',
      title: 'Exploration Epic',
      summary: 'Exploring options.',
      stage: 'solution-exploration',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T10:00:00.000Z',
    })
    await store.saveEpic({
      slug: 'dogfood-epic',
      code: 'custom-code',
      title: 'Dogfood Epic',
      summary: 'Dogfooding.',
      stage: 'dogfooding',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T10:00:00.000Z',
    })
    const result = await new ListEpics(store).execute({})
    const created = await new CreateEpic(store).execute({
      title: 'Next After Non Numeric',
      summary: 'Summary.',
    })

    expect(result.epics.find((e) => e.slug === 'expl-epic')?.activeDocType).toBe(
      'solution-exploration',
    )
    expect(result.epics.find((e) => e.slug === 'dogfood-epic')?.activeDocType).toBe('dogfooding')
    expect(created.epic.code).toBe('EP-51')
  })

  it('loads workspace and single planning document with threads and edits', async () => {
    const store = new InMemoryPlanningAdapter()
    const workspace = await new GetEpicWorkspace(store).execute({
      epicSlug: 'software-factory-ux',
    })
    const doc = await new ReadPlanningDocument(store).execute({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
    })

    expect(workspace.documents).toHaveLength(6)
    expect(workspace.threads).toHaveLength(2)
    expect(doc.document.docType).toBe('prd')
    expect(doc.agentEdits).toHaveLength(1)
  })

  it('throws domain errors when workspace or document is missing', async () => {
    const store = InMemoryPlanningAdapter.empty()
    await store.saveEpic({
      slug: 'only-epic',
      code: 'EP-99',
      title: 'Only Epic',
      summary: 'No docs.',
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T10:00:00.000Z',
    })

    await expect(new GetEpicWorkspace(store).execute({ epicSlug: 'missing' })).rejects.toThrow(
      EpicNotFoundError,
    )
    await expect(
      new ReadPlanningDocument(store).execute({ epicSlug: 'missing', docType: 'prd' }),
    ).rejects.toThrow(EpicNotFoundError)
    await expect(
      new ReadPlanningDocument(store).execute({ epicSlug: 'only-epic', docType: 'prd' }),
    ).rejects.toThrow(PlanningDocumentNotFoundError)
  })

  it('creates an epic with 6 initial docs and rejects duplicates', async () => {
    const store = new InMemoryPlanningAdapter()
    const createEpic = new CreateEpic(store)

    const created = await createEpic.execute({
      title: 'Automated Release Pipeline',
      summary: 'Tag and publish packages safely.',
      nowIso: '2026-11-28T12:00:00.000Z',
    })
    const explicit = await createEpic.execute({
      title: 'Custom Epic',
      summary: 'Explicit slug and code.',
      slug: 'custom-epic',
      code: 'EP-40',
    })

    expect(created.epic.slug).toBe('automated-release-pipeline')
    expect(created.documents).toHaveLength(6)
    expect(explicit.epic.code).toBe('EP-40')
    await expect(
      createEpic.execute({ title: 'Duplicate', summary: 'Same', slug: 'custom-epic' }),
    ).rejects.toThrow(DuplicateEpicError)
  })

  it('transitions epic stages via approve-current, set-stage, and ship', async () => {
    const store = new InMemoryPlanningAdapter()
    const transition = new TransitionEpicStage(store)

    const approved = await transition.execute({
      epicSlug: 'software-factory-ux',
      action: 'approve-current',
      nowIso: '2026-11-28T12:00:00.000Z',
    })
    const reverted = await transition.execute({
      epicSlug: 'software-factory-ux',
      action: 'set-stage',
      targetStage: 'prd-drafting',
    })
    const shipped = await transition.execute({
      epicSlug: 'role-check-incremental-cache',
      action: 'ship',
    })

    expect(approved.epic.stage).toBe('architecture-drafting')
    expect(reverted.epic.stage).toBe('prd-drafting')
    expect(shipped.epic.archiveState).toBe('shipped')
  })

  it('rejects invalid TransitionEpicStage calls', async () => {
    const store = new InMemoryPlanningAdapter()
    const transition = new TransitionEpicStage(store)

    await expect(
      transition.execute({ epicSlug: 'missing', action: 'approve-current' }),
    ).rejects.toThrow(EpicNotFoundError)
    await expect(
      transition.execute({ epicSlug: 'software-factory-ux', action: 'set-stage' }),
    ).rejects.toThrow(InvalidStageTransitionError)
  })

  it('writes documents with optimistic concurrency and keeps attached threads when quote remains', async () => {
    const store = new InMemoryPlanningAdapter()
    const readDoc = new ReadPlanningDocument(store)
    const writeDoc = new WritePlanningDocument(store)

    const initial = await readDoc.execute({ epicSlug: 'software-factory-ux', docType: 'prd' })
    const keptAttached = await writeDoc.execute({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: `${initial.document.markdown}\n\nAdditional paragraph.`,
      expectedRevision: initial.document.revision,
    })
    const result = await writeDoc.execute({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# Completely Rewritten PRD\n\nAll prior sentences replaced.',
      expectedRevision: keptAttached.document.revision,
      status: 'approved',
      nowIso: '2026-11-28T12:10:00.000Z',
    })
    const after = await readDoc.execute({ epicSlug: 'software-factory-ux', docType: 'prd' })

    expect(keptAttached.detachedThreadIds).toStrictEqual(['T-02'])
    expect(result.detachedThreadIds).toStrictEqual(['T-01', 'T-02'])
    expect(after.threads.every((thread) => thread.anchorState === 'detached')).toBe(true)
    expect(after.threads[0]?.anchor.quote).toBe(
      'refractive frosted glass panels and connected flow-node topology',
    )
  })

  it('rejects stale revision writes on WritePlanningDocument', async () => {
    const store = new InMemoryPlanningAdapter()
    const initial = await new ReadPlanningDocument(store).execute({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
    })
    await expect(
      new WritePlanningDocument(store).execute({
        epicSlug: 'software-factory-ux',
        docType: 'prd',
        markdown: '# Stale',
        expectedRevision: '0'.repeat(64),
      }),
    ).rejects.toThrow(DocumentRevisionConflictError)
    expect(initial.document.revision).toHaveLength(64)
  })

  it('handles missing docs and concurrent store conflicts during WritePlanningDocument', async () => {
    const base = new InMemoryPlanningAdapter()
    const doc = await base.readDocument('software-factory-ux', 'prd')
    const fallbackDoc = PlanningDocument.fromMarkdown({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      markdown: '# Fallback',
      status: 'draft',
      updatedAt: '2026-11-28T10:00:00.000Z',
    }).toSnapshot()
    const conflictStore: PlanningStorePort = {
      ...base,
      listEpics: () => base.listEpics(),
      getEpic: (slug) => base.getEpic(slug),
      saveEpic: (epic) => base.saveEpic(epic),
      readDocument: (slug, docType) => base.readDocument(slug, docType),
      createDocument: (d) => base.createDocument(d),
      writeDocument: async () => ({
        status: 'conflict',
        expectedRevision: doc?.revision ?? 'missing-rev',
        actualRevision: 'other-revision',
        currentDocument: doc ?? fallbackDoc,
      }),
      listThreads: (slug, docType) => base.listThreads(slug, docType),
      saveThread: (t) => base.saveThread(t),
      listAgentEdits: (slug, docType) => base.listAgentEdits(slug, docType),
      saveAgentEdit: (e) => base.saveAgentEdit(e),
    }
    const notFoundStore: PlanningStorePort = {
      ...conflictStore,
      writeDocument: async () => ({ status: 'not-found' }),
    }

    await expect(
      new WritePlanningDocument(base).execute({
        epicSlug: 'missing',
        docType: 'prd',
        markdown: '# X',
        expectedRevision: 'abc',
      }),
    ).rejects.toThrow(EpicNotFoundError)
    await expect(
      new WritePlanningDocument(InMemoryPlanningAdapter.empty()).execute({
        epicSlug: 'missing',
        docType: 'prd',
        markdown: '# X',
        expectedRevision: 'abc',
      }),
    ).rejects.toThrow(EpicNotFoundError)
    await expect(
      new WritePlanningDocument(conflictStore).execute({
        epicSlug: 'software-factory-ux',
        docType: 'prd',
        markdown: '# Race',
        expectedRevision: doc?.revision ?? 'missing-rev',
      }),
    ).rejects.toThrow(DocumentRevisionConflictError)
    await expect(
      new WritePlanningDocument(notFoundStore).execute({
        epicSlug: 'software-factory-ux',
        docType: 'prd',
        markdown: '# Race',
        expectedRevision: doc?.revision ?? 'missing-rev',
      }),
    ).rejects.toThrow(PlanningDocumentNotFoundError)
  })

  it('rejects WritePlanningDocument when epic exists without target document', async () => {
    const store = InMemoryPlanningAdapter.empty()
    await store.saveEpic({
      slug: 'no-doc-epic',
      code: 'EP-88',
      title: 'No Doc',
      summary: 'Missing doc.',
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T10:00:00.000Z',
    })

    await expect(
      new WritePlanningDocument(store).execute({
        epicSlug: 'no-doc-epic',
        docType: 'prd',
        markdown: '# X',
        expectedRevision: 'abc',
      }),
    ).rejects.toThrow(PlanningDocumentNotFoundError)
  })

  it('creates, lists, replies to, resolves, and reopens comment threads', async () => {
    const store = new InMemoryPlanningAdapter()
    const created = await new CreateCommentThread(store).execute({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: {
        quote: 'single desktop workspace',
        prefix: 'in a ',
        suffix: '.',
        headingPath: '1. Overview',
      },
      body: 'Confirm desktop-only target.',
    })
    const replied = await new ReplyToCommentThread(store).execute({
      epicSlug: 'software-factory-ux',
      threadId: created.thread.id,
      author: 'agent',
      body: 'Confirmed 1440x900 and 1280x800.',
    })
    const resolved = await new ResolveCommentThread(store).execute({
      epicSlug: 'software-factory-ux',
      threadId: created.thread.id,
    })
    const reopened = await new ReopenCommentThread(store).execute({
      epicSlug: 'software-factory-ux',
      threadId: created.thread.id,
    })

    expect(replied.thread.messages).toHaveLength(2)
    expect(resolved.thread.status).toBe('resolved')
    expect(reopened.thread.status).toBe('open')
  })

  it('filters comment threads and records/acknowledges agent edits', async () => {
    const store = new InMemoryPlanningAdapter()
    const listThreads = new ListCommentThreads(store)
    const openThreads = await listThreads.execute({ status: 'open' })
    const docThreads = await listThreads.execute({
      epicSlug: 'software-factory-ux',
      docType: 'prd',
    })
    const recorded = await new RecordAgentEdit(store).execute({
      epicSlug: 'software-factory-ux',
      docType: 'architecture',
      kind: 'proposed',
      summary: 'Proposed TipTap schema.',
    })
    const acked = await new AcknowledgeAgentEdit(store).execute({
      epicSlug: 'software-factory-ux',
      noticeId: recorded.notice.id,
    })

    expect(openThreads.threads).toHaveLength(2)
    expect(docThreads.threads).toHaveLength(2)
    expect(acked.notice.acknowledged).toBe(true)
  })

  it('throws missing errors for thread and agent edit commands', async () => {
    const store = new InMemoryPlanningAdapter()

    await expect(
      new CreateCommentThread(store).execute({
        epicSlug: 'missing',
        docType: 'prd',
        anchor: { quote: 'q', prefix: '', suffix: '', headingPath: 'h' },
        body: 'b',
      }),
    ).rejects.toThrow(EpicNotFoundError)
    await expect(
      new ReplyToCommentThread(store).execute({
        epicSlug: 'software-factory-ux',
        threadId: 'missing',
        author: 'agent',
        body: 'b',
      }),
    ).rejects.toThrow(CommentThreadNotFoundError)
    await expect(
      new ResolveCommentThread(store).execute({
        epicSlug: 'software-factory-ux',
        threadId: 'missing',
      }),
    ).rejects.toThrow(CommentThreadNotFoundError)
    await expect(
      new ReopenCommentThread(store).execute({
        epicSlug: 'software-factory-ux',
        threadId: 'missing',
      }),
    ).rejects.toThrow(CommentThreadNotFoundError)
  })

  it('throws missing errors for RecordAgentEdit and AcknowledgeAgentEdit', async () => {
    const store = new InMemoryPlanningAdapter()

    await expect(
      new RecordAgentEdit(store).execute({
        epicSlug: 'missing',
        docType: 'prd',
        kind: 'applied',
        summary: 's',
      }),
    ).rejects.toThrow(EpicNotFoundError)
    await expect(
      new AcknowledgeAgentEdit(store).execute({
        epicSlug: 'software-factory-ux',
        noticeId: 'missing',
      }),
    ).rejects.toThrow(AgentEditNoticeNotFoundError)
  })
})
