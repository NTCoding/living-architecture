import { DraftClaimsApprovalError } from '@software-factory/planning-domain-model'
import { describe, expect, it } from 'vitest'
import {
  EpicRepository,
  InMemoryPlanningStorageClient,
  PlanningDocumentLoader,
  ReadPlanningDocument,
  WritePlanningDocument,
} from '../../../index'

const EPIC_SLUG = 'cross-repo-graph-linking'

function setupStack() {
  const storage = new InMemoryPlanningStorageClient()
  return {
    epics: new EpicRepository(storage),
    documentLoader: new PlanningDocumentLoader(storage),
  }
}

describe('WritePlanningDocument', () => {
  it('refuses a draft whose opening lines declare it approved', async () => {
    const { epics, documentLoader } = setupStack()
    const unwritten = await new ReadPlanningDocument(documentLoader).execute({
      epicSlug: EPIC_SLUG,
      docType: 'problem-definition',
    })

    await expect(
      new WritePlanningDocument(epics).execute({
        epicSlug: EPIC_SLUG,
        docType: 'problem-definition',
        markdown: [
          '# Problem Definition: Waiting on me',
          '',
          '**Status:** Approved',
          '',
          '## Who',
          '',
          'Maintainers.',
        ].join('\n'),
        expectedRevision: unwritten.document.revision,
        status: 'draft',
        nowIso: '2026-11-30T09:10:00.000Z',
      }),
    ).rejects.toBeInstanceOf(DraftClaimsApprovalError)

    const kept = await new ReadPlanningDocument(documentLoader).execute({
      epicSlug: EPIC_SLUG,
      docType: 'problem-definition',
    })
    expect(kept.document.markdown).toBe(unwritten.document.markdown)
  })

  it('writes the draft when its opening block claims no approval', async () => {
    const { epics, documentLoader } = setupStack()
    const unwritten = await new ReadPlanningDocument(documentLoader).execute({
      epicSlug: EPIC_SLUG,
      docType: 'problem-definition',
    })

    const written = await new WritePlanningDocument(epics).execute({
      epicSlug: EPIC_SLUG,
      docType: 'problem-definition',
      markdown: ['# Problem Definition: Cross-Repo Graph Linking', '', '## Who'].join('\n'),
      expectedRevision: unwritten.document.revision,
      status: 'draft',
      nowIso: '2026-11-30T09:10:00.000Z',
    })

    expect(written.document.status).toBe('draft')
  })

  it('defaults updatedAt timestamp when nowIso is omitted', async () => {
    const { epics, documentLoader } = setupStack()
    const unwritten = await new ReadPlanningDocument(documentLoader).execute({
      epicSlug: EPIC_SLUG,
      docType: 'problem-definition',
    })

    const written = await new WritePlanningDocument(epics).execute({
      epicSlug: EPIC_SLUG,
      docType: 'problem-definition',
      markdown: ['# Problem Definition: Cross-Repo Graph Linking', '', '## Who'].join('\n'),
      expectedRevision: unwritten.document.revision,
    })

    expect(written.document.updatedAt.endsWith('Z')).toBe(true)
  })
})
