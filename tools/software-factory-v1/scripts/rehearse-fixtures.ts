import type {
  CommentThreadSnapshot,
  EpicSnapshot,
  PlanningDocumentSnapshot,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'

export const EPIC_SLUG = 'the-queue-that-names-what-waits-on-me'

export const EPIC: EpicSnapshot = {
  slug: EPIC_SLUG,
  code: 'EP-1',
  title: 'The queue that names what waits on me',
  summary: 'A queue that names the one epic waiting on the maintainer.',
  stage: 'solution-exploration',
  archiveState: 'active',
  githubIssueNumbers: [],
  updatedAt: '2026-01-02T03:00:00.000Z',
}

export const DOCUMENT: PlanningDocumentSnapshot = {
  epicSlug: EPIC_SLUG,
  docType: 'problem-definition',
  title: 'Problem definition',
  markdown: '# The problem\n\nThe maintainer runs the planning alone.\n',
  revision: 'revision-1',
  status: 'approved',
  updatedAt: '2026-01-02T03:00:00.000Z',
}

export const THREAD: CommentThreadSnapshot = {
  id: 'T-1',
  epicSlug: EPIC_SLUG,
  docType: 'solution-exploration',
  anchor: {
    quote: 'the sentence you quoted',
    prefix: '',
    suffix: '',
    headingPath: '§ What the shape of the answer',
  },
  anchorState: 'attached',
  status: 'open',
  messages: [
    {
      id: 'M-1',
      author: 'human',
      body: 'This sentence decides how the row reads.',
      createdAt: '2026-01-02T03:00:00.000Z',
    },
  ],
  createdAt: '2026-01-02T03:00:00.000Z',
  updatedAt: '2026-01-02T03:00:00.000Z',
}

export const QUESTIONS: PlanningStageQuestions = {
  epicSlug: EPIC_SLUG,
  stage: 'problem-definition',
  questions: [
    {
      id: 'problem-definition-open-1',
      question: 'What does the person who runs this need number 1 to settle?',
      round: 1,
      why: 'Names one thing the problem-definition document has to decide.',
      answer: 'The round it waits on.',
    },
  ],
  updatedAt: '2026-01-02T03:00:00.000Z',
}

export const WORKSPACE_ANSWER = JSON.stringify({
  epic: EPIC,
  stageRail: [],
  documents: [DOCUMENT],
  threads: [THREAD],
  agentEdits: [],
  questions: [QUESTIONS],
  agentRequests: [],
})

export const MILESTONE_TICKETS_ANSWER = JSON.stringify({
  epicSlug: EPIC_SLUG,
  deliveryPlan: 'present',
  availability: { status: 'available' },
  milestones: [
    {
      code: 'M1',
      title: 'A row above the board names the epic that waits on the maintainer',
      deliverables: [
        {
          code: 'D1.1',
          title: 'The queue reads the stage questions of every active epic',
          ticketNumber: 431,
          changeRequests: [],
        },
        {
          code: 'D1.2',
          title: 'The queue names the round the epic waits on',
          changeRequests: [],
        },
      ],
      mergedCount: 0,
      totalCount: 2,
    },
  ],
  unassignedTickets: [],
  changeRequests: [],
})
