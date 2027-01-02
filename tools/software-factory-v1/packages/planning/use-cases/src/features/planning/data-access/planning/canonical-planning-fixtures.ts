import {
  DocumentRevision,
  PLANNING_DOCUMENT_TYPES,
  type AgentEditNoticeSnapshot,
  type AgentRequestSnapshot,
  type CommentThreadSnapshot,
  type DocumentStatus,
  type EpicSnapshot,
  type PlanningDocumentSnapshot,
  type PlanningDocumentType,
  type PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { canonicalCommentThreads } from './canonical-comment-threads'
import { canonicalDocumentsOfEpicsInPlanning } from './canonical-documents-of-epics-in-planning'
import { canonicalDocumentsOfPlannedEpics } from './canonical-documents-of-planned-epics'
import { canonicalDocumentsOfShippedEpics } from './canonical-documents-of-shipped-epics'

/** @riviere-role data-access-model */
export interface PlanningFixtureSeed {
  readonly epics: readonly EpicSnapshot[]
  readonly documents: readonly PlanningDocumentSnapshot[]
  readonly threads: readonly CommentThreadSnapshot[]
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly questions: readonly PlanningStageQuestions[]
  readonly agentRequests: Readonly<Record<string, readonly AgentRequestSnapshot[]>>
}

const DOC_TITLES: Readonly<Record<PlanningDocumentType, string>> = {
  'problem-definition': 'Problem Definition',
  'solution-exploration': 'Solution Exploration',
  prd: 'Product Requirements Document',
  architecture: 'Technical Architecture',
  dogfooding: 'Dogfooding Plan',
  delivery: 'Delivery Plan',
}

function buildDoc(
  epicSlug: string,
  docType: PlanningDocumentType,
  markdown: string,
  status: DocumentStatus,
  updatedAt: string,
): PlanningDocumentSnapshot {
  return {
    epicSlug,
    docType,
    title: DOC_TITLES[docType],
    markdown,
    revision: DocumentRevision.fromContent(markdown).toString(),
    status,
    updatedAt,
  }
}

function documentsOf(
  epics: readonly EpicSnapshot[],
  markdownByEpic: Readonly<Record<string, Partial<Readonly<Record<PlanningDocumentType, string>>>>>,
): readonly PlanningDocumentSnapshot[] {
  return epics.flatMap((epic) =>
    PLANNING_DOCUMENT_TYPES.flatMap((docType) => {
      const markdown = markdownByEpic[epic.slug]?.[docType]
      if (markdown === undefined) return []
      const status = docType === epic.stage ? 'draft' : 'approved'
      return [buildDoc(epic.slug, docType, markdown, status, epic.updatedAt)]
    }),
  )
}

/** @riviere-role data-access-storage */
export function createCanonicalPlanningFixtures(): PlanningFixtureSeed {
  const epics: readonly EpicSnapshot[] = [
    {
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'One place for the documents, the tickets and the agents of every epic.',
      stage: 'prd',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-28T10:15:00.000Z',
    },
    {
      slug: 'cross-repo-graph-linking',
      code: 'EP-16',
      title: 'Cross-Repo Graph Linking',
      summary: 'Connect extracted Rivière flows across separate repositories.',
      stage: 'problem-definition',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-26T09:00:00.000Z',
    },
    {
      slug: 'eclair-filters',
      code: 'EP-17',
      title: 'Éclair Filters',
      summary: 'Interactive flow filtering and subdomain slicing inside Éclair.',
      stage: 'architecture',
      archiveState: 'active',
      githubIssueNumbers: [],
      updatedAt: '2026-11-27T14:20:00.000Z',
    },
    {
      slug: 'role-check-incremental-cache',
      code: 'EP-14',
      title: 'Role Check Incremental Cache',
      summary: 'Cache AST role-enforcement analysis on unchanged workspace packages.',
      stage: 'planning-complete',
      archiveState: 'active',
      githubMilestone: 'role-check-incremental-cache',
      githubIssueNumbers: [511, 512, 513, 514, 515, 516],
      updatedAt: '2026-11-27T18:00:00.000Z',
    },
    {
      slug: 'riviere-extraction-workflows-v1',
      code: 'EP-13',
      title: 'Extraction Workflows V1',
      summary: 'Declarative extract → link → validate → write graph pipelines.',
      stage: 'planning-complete',
      archiveState: 'active',
      githubMilestone: 'riviere-extraction-workflows-v1',
      githubIssueNumbers: [405, 407, 409, 410, 411, 412],
      updatedAt: '2026-11-28T11:30:00.000Z',
    },
    {
      slug: 'pr-architecture-diff-summaries',
      code: 'EP-12',
      title: 'PR Architecture Diff Summaries',
      summary: 'Automated PR comments showing flow-level changes.',
      stage: 'planning-complete',
      archiveState: 'active',
      githubMilestone: 'pr-architecture-diff-summaries',
      githubIssueNumbers: [425],
      updatedAt: '2026-11-28T09:45:00.000Z',
    },
    {
      slug: 'phase-12-connection-detection',
      code: 'EP-11',
      title: 'Phase 12 · Connection Detection',
      summary: 'Static TypeScript call-graph connection detection across handlers and ports.',
      stage: 'planning-complete',
      archiveState: 'shipped',
      githubMilestone: 'phase-12-connection-detection',
      githubIssueNumbers: [380, 381, 382],
      updatedAt: '2026-11-15T12:00:00.000Z',
    },
    {
      slug: 'phase-11-metadata-extraction',
      code: 'EP-10',
      title: 'Phase 11 · Metadata Extraction',
      summary: 'Deterministic extraction of component metadata and custom properties.',
      stage: 'planning-complete',
      archiveState: 'shipped',
      githubMilestone: 'phase-11-metadata-extraction',
      githubIssueNumbers: [350, 351],
      updatedAt: '2026-11-05T12:00:00.000Z',
    },
    {
      slug: 'phase-10-typescript-extraction',
      code: 'EP-09',
      title: 'Phase 10 · TypeScript Extraction',
      summary: 'Extract draft components from TypeScript ASTs via ts-morph.',
      stage: 'planning-complete',
      archiveState: 'shipped',
      githubMilestone: 'phase-10-typescript-extraction',
      githubIssueNumbers: [320, 321],
      updatedAt: '2026-10-20T12:00:00.000Z',
    },
  ]

  const documents = documentsOf(epics, {
    ...canonicalDocumentsOfEpicsInPlanning(),
    ...canonicalDocumentsOfPlannedEpics(),
    ...canonicalDocumentsOfShippedEpics(),
  })

  const threads = canonicalCommentThreads()

  const agentEdits: readonly AgentEditNoticeSnapshot[] = [
    {
      id: 'E-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      kind: 'applied',
      summary:
        'I removed the emails from the requirements, and the inbox now has a limit of 10 seconds.',
      createdAt: '2026-11-28T10:13:00.000Z',
      acknowledged: false,
    },
  ]

  const questions: readonly PlanningStageQuestions[] = [
    {
      epicSlug: 'cross-repo-graph-linking',
      stage: 'problem-definition',
      updatedAt: '2026-11-29T10:12:00.000Z',
      questions: [
        {
          id: 'q-who',
          round: 1,
          question: 'Who runs into this problem most often?',
          answer: 'Maintainers who own a flow that starts in one repository and ends in another.',
          answeredAt: '2026-11-29T10:05:00.000Z',
        },
        {
          id: 'q-what',
          round: 1,
          question:
            'Which flow did you last fail to follow because it continued in another repository?',
        },
        {
          id: 'q-where',
          round: 1,
          question: 'What do you do today when a graph ends at the border of a repository?',
        },
        {
          id: 'q-why',
          round: 1,
          question: 'What went wrong because nobody saw the whole flow?',
        },
      ],
    },
  ]

  return { epics, documents, threads, agentEdits, questions, agentRequests: {} }
}
