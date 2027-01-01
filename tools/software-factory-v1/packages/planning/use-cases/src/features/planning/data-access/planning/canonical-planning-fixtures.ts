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

function buildStandardDocs(
  epicSlug: string,
  title: string,
  summary: string,
  status: DocumentStatus,
  updatedAt: string,
  overrides: Partial<Readonly<Record<PlanningDocumentType, string>>>,
): readonly PlanningDocumentSnapshot[] {
  return PLANNING_DOCUMENT_TYPES.map((docType) => {
    const markdown =
      overrides[docType] ??
      `# ${DOC_TITLES[docType]}: ${title}\n\n${summary}\n\n## Scope\n\nThis is an example. The document of a real epic has its full text here.`
    return buildDoc(epicSlug, docType, markdown, status, updatedAt)
  })
}

const SOFTWARE_FACTORY_PRD = `# PRD: Software Factory UX

## 1. Overview

The maintainer plans an epic, follows the agents and reviews their work in one place.

## 2. Product Decision

Every document of an epic is in one workspace, and the comments are beside the words that they are about.

The tickets of this epic are grouped by milestone.`

const SOFTWARE_FACTORY_DELIVERY = `# Delivery Plan: Software Factory UX

### M1: Every epic is on a board

#### D1.1: Show the menu and the top bar on every page (#501)

- Issue: #501

#### D1.2: Show every epic on a board, by stage (#502)

- Issue: #502

### M2: A person can review a document and follow a ticket

#### D2.1: Comment on a passage of a document (#503)

- Issue: #503

#### D2.2: Show how long each step of a ticket took (#504)

- Issue: #504`

const EXTRACTION_WORKFLOWS_DELIVERY = `# Delivery Plan: Riviere Extraction Workflows V1

### M1: Retire ExtractionProject

#### D1.1: Introduce the approved extraction model (#405)

- Issue: #405

#### D1.2: Replace old extraction aggregate path with RiviereProject (#407)

- Issue: #407

### M2: Workflow Loading & Run Logs

#### D2.1: Load named workflow as RiviereProject (#409)

- Issue: #409

#### D2.2: Emit structured run logs (#410)

- Issue: #410

#### D2.3: Persist workflow snapshot checkpoints (#411)

- Issue: #411

#### D2.4: Reject invalid workflows (#412)

- Issue: #412`

const ROLE_CHECK_CACHE_DELIVERY = `# Delivery Plan: Role Check Incremental Cache

### M1: Unchanged packages are skipped

#### D1.1: Hash the source files of a package (#511)

- Dependencies: None

#### D1.2: Store the result of a role check by hash (#512)

- Dependencies: D1.1

#### D1.3: Skip a package whose hash did not change (#513)

- Dependencies: D1.1 and D1.2

### M2: The cache can be trusted

#### D2.1: Drop stored results when the role configuration changes (#514)

- Dependencies: D1.2

#### D2.2: Report how many packages were skipped (#515)

- Dependencies: D1.3

#### D2.3: Run the cache in CI (#516)

- Dependencies: D2.1 and D2.2`

/** @riviere-role data-access-storage */
export function createCanonicalPlanningFixtures(): PlanningFixtureSeed {
  const epics: readonly EpicSnapshot[] = [
    {
      slug: 'software-factory-ux',
      code: 'EP-15',
      title: 'Software Factory UX',
      summary: 'Plan an epic, comment on its documents and follow the agents in one place.',
      stage: 'prd',
      archiveState: 'active',
      githubMilestone: 'software-factory-ux',
      githubIssueNumbers: [501, 502, 503, 504],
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

  const documents: readonly PlanningDocumentSnapshot[] = [
    ...buildStandardDocs(
      'software-factory-ux',
      'Software Factory UX',
      'Plan an epic, comment on its documents and follow the agents in one place.',
      'draft',
      '2026-11-28T10:15:00.000Z',
      {
        prd: SOFTWARE_FACTORY_PRD,
        delivery: SOFTWARE_FACTORY_DELIVERY,
      },
    ),
    ...buildStandardDocs(
      'cross-repo-graph-linking',
      'Cross-Repo Graph Linking',
      'Connect extracted Rivière flows across separate repositories.',
      'draft',
      '2026-11-26T09:00:00.000Z',
      {},
    ),
    ...buildStandardDocs(
      'eclair-filters',
      'Éclair Filters',
      'Interactive flow filtering and subdomain slicing inside Éclair.',
      'draft',
      '2026-11-27T14:20:00.000Z',
      {},
    ).filter((document) => document.docType !== 'architecture'),
    ...buildStandardDocs(
      'role-check-incremental-cache',
      'Role Check Incremental Cache',
      'Cache AST role-enforcement analysis on unchanged workspace packages.',
      'approved',
      '2026-11-27T18:00:00.000Z',
      { delivery: ROLE_CHECK_CACHE_DELIVERY },
    ),
    ...buildStandardDocs(
      'riviere-extraction-workflows-v1',
      'Extraction Workflows V1',
      'Declarative extract → link → validate → write graph pipelines.',
      'approved',
      '2026-11-28T11:30:00.000Z',
      {
        delivery: EXTRACTION_WORKFLOWS_DELIVERY,
      },
    ),
    ...buildStandardDocs(
      'pr-architecture-diff-summaries',
      'PR Architecture Diff Summaries',
      'Automated PR comments showing flow-level changes.',
      'approved',
      '2026-11-28T09:45:00.000Z',
      {},
    ),
    ...buildStandardDocs(
      'phase-12-connection-detection',
      'Phase 12 · Connection Detection',
      'Static TypeScript call-graph connection detection across handlers and ports.',
      'approved',
      '2026-11-15T12:00:00.000Z',
      {},
    ),
    ...buildStandardDocs(
      'phase-11-metadata-extraction',
      'Phase 11 · Metadata Extraction',
      'Deterministic extraction of component metadata and custom properties.',
      'approved',
      '2026-11-05T12:00:00.000Z',
      {},
    ),
    ...buildStandardDocs(
      'phase-10-typescript-extraction',
      'Phase 10 · TypeScript Extraction',
      'Extract draft components from TypeScript ASTs via ts-morph.',
      'approved',
      '2026-10-20T12:00:00.000Z',
      {},
    ),
  ]

  const threads: readonly CommentThreadSnapshot[] = [
    {
      id: 'T-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: {
        quote: 'the comments are beside the words that they are about',
        prefix: 'and ',
        suffix: '.',
        headingPath: '2. Product Decision',
      },
      anchorState: 'attached',
      status: 'open',
      messages: [
        {
          id: 'm-01',
          author: 'human',
          body: 'I want to see a comment without losing my place in the text.',
          createdAt: '2026-11-28T10:05:00.000Z',
        },
        {
          id: 'm-02',
          author: 'agent',
          body: 'The comment stays level with its passage while you scroll.',
          createdAt: '2026-11-28T10:12:00.000Z',
        },
      ],
      createdAt: '2026-11-28T10:05:00.000Z',
      updatedAt: '2026-11-28T10:12:00.000Z',
    },
    {
      id: 'T-02',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      anchor: {
        quote: 'a badge in the side menu',
        prefix: 'Show an ',
        suffix: ' when something waits.',
        headingPath: '1. Overview',
      },
      anchorState: 'detached',
      status: 'open',
      messages: [
        {
          id: 'm-03',
          author: 'human',
          body: 'Put the inbox at the top right, so I see it on every page.',
          createdAt: '2026-11-28T09:30:00.000Z',
        },
      ],
      createdAt: '2026-11-28T09:30:00.000Z',
      updatedAt: '2026-11-28T09:40:00.000Z',
    },
  ]

  const agentEdits: readonly AgentEditNoticeSnapshot[] = [
    {
      id: 'E-01',
      epicSlug: 'software-factory-ux',
      docType: 'prd',
      kind: 'applied',
      summary: 'Added what happens to a comment when its passage changes.',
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
          question: 'Who has the problem?',
          answer: 'Maintainers who own a flow that starts in one repository and ends in another.',
          answeredAt: '2026-11-29T10:05:00.000Z',
        },
        { id: 'q-what', round: 1, question: 'What is the problem?' },
        { id: 'q-where', round: 1, question: 'Where and when does it happen?' },
        { id: 'q-why', round: 1, question: 'Why does it matter?' },
      ],
    },
  ]

  return { epics, documents, threads, agentEdits, questions, agentRequests: {} }
}
