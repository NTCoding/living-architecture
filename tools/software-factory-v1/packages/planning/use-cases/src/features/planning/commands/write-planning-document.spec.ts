import { DraftClaimsApprovalError } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  EpicRepository,
  EpicWorkspaceLoader,
  GetEpicWorkspace,
  InMemoryPlanningStorageClient,
  PlanningDocumentLoader,
  ReadPlanningDocument,
  WritePlanningDocument,
  type WritePlanningDocumentInput,
} from '../../../index'

const EPIC_SLUG = 'cross-repo-graph-linking'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    epics: new EpicRepository(storage),
    documentLoader: new PlanningDocumentLoader(storage),
    workspaceLoader: new EpicWorkspaceLoader(storage),
  }
}

const DRAFT_THAT_CLAIMS_APPROVAL = [
  '# Problem Definition: Waiting on me',
  '',
  '**Status:** Approved',
  '',
  '## Who',
  '',
  'Maintainers.',
].join('\n')

const DRAFT = ['# Problem Definition: Cross-Repo Graph Linking', '', '## Who'].join('\n')

const ANSWERS_SENT = { job: 'answers-sent', stage: 'problem-definition' } as const

async function requestAgentWork(epics: EpicRepository): Promise<void> {
  const epic = await epics.loadBySlug(EPIC_SLUG)
  epic.requestAgentWork(ANSWERS_SENT)
  await epics.save(epic)
}

async function readTheProblemDefinition(documentLoader: PlanningDocumentLoader) {
  const { document } = await new ReadPlanningDocument(documentLoader).execute({
    epicSlug: EPIC_SLUG,
    docType: 'problem-definition',
  })
  return document
}

async function writeTheProblemDefinition(
  { epics, documentLoader }: ReturnType<typeof setupStack>,
  markdown: string,
  options: Pick<WritePlanningDocumentInput, 'status' | 'servedRequest' | 'nowIso'> = {
    status: 'draft',
    nowIso: '2026-11-30T09:10:00.000Z',
  },
) {
  const { revision } = await readTheProblemDefinition(documentLoader)
  return new WritePlanningDocument(epics).execute({
    epicSlug: EPIC_SLUG,
    docType: 'problem-definition',
    markdown,
    expectedRevision: revision,
    ...options,
  })
}

describe('WritePlanningDocument', () => {
  it('throws DraftClaimsApprovalError for a draft that says it is approved', async () => {
    const stack = setupStack()

    await expect(
      writeTheProblemDefinition(stack, DRAFT_THAT_CLAIMS_APPROVAL),
    ).rejects.toBeInstanceOf(DraftClaimsApprovalError)
  })

  it('keeps the stored document when it refuses a draft', async () => {
    const stack = setupStack()
    const unwritten = await readTheProblemDefinition(stack.documentLoader)

    await expect(
      writeTheProblemDefinition(stack, DRAFT_THAT_CLAIMS_APPROVAL),
    ).rejects.toBeInstanceOf(DraftClaimsApprovalError)

    const kept = await readTheProblemDefinition(stack.documentLoader)
    expect(kept.markdown).toBe(unwritten.markdown)
  })

  it('stores a draft that claims no approval as a draft', async () => {
    const written = await writeTheProblemDefinition(setupStack(), DRAFT)

    expect(written.document.status).toBe('draft')
  })

  it('stamps the document with the current time when no time is given', async () => {
    const written = await writeTheProblemDefinition(setupStack(), DRAFT, {})

    expect(written.document.updatedAt.endsWith('Z')).toBe(true)
  })

  it('removes the questions of the stage whose document it writes', async () => {
    const stack = setupStack()

    await writeTheProblemDefinition(stack, DRAFT)

    const workspace = await new GetEpicWorkspace(stack.workspaceLoader).execute({
      epicSlug: EPIC_SLUG,
    })
    expect(workspace.questions).toStrictEqual([])
  })

  it('moves the stage whose document it writes to drafting', async () => {
    const stack = setupStack()

    await writeTheProblemDefinition(stack, DRAFT)

    const workspace = await new GetEpicWorkspace(stack.workspaceLoader).execute({
      epicSlug: EPIC_SLUG,
    })
    const row = workspace.stageRail.find((candidate) => candidate.stage === 'problem-definition')
    expect(row?.phase).toStrictEqual({ status: 'drafting' })
  })

  it('completes the request that the draft answers', async () => {
    const stack = setupStack()
    await requestAgentWork(stack.epics)

    const written = await writeTheProblemDefinition(stack, DRAFT, {
      status: 'draft',
      servedRequest: ANSWERS_SENT,
      nowIso: '2026-11-30T09:10:00.000Z',
    })

    expect(written.requestCompleted).toBe(true)
  })

  it('removes the request that the draft answers in the same save', async () => {
    const stack = setupStack()
    await requestAgentWork(stack.epics)

    await writeTheProblemDefinition(stack, DRAFT, {
      status: 'draft',
      servedRequest: ANSWERS_SENT,
      nowIso: '2026-11-30T09:10:00.000Z',
    })

    const epic = await stack.epics.loadBySlug(EPIC_SLUG)
    expect(epic.toAgentRequestSnapshots()).not.toContainEqual(ANSWERS_SENT)
  })
})
