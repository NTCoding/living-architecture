import type {
  AgentConversation,
  ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import type {
  CommentMessageSnapshot,
  EpicSummary,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { DirectorInboxItem } from './director-inbox-item'

type AgentWork = Parameters<typeof DirectorInboxItem.fromAgentWork>[1]

const RUN: ExecutionRunSummary = {
  runId: 'issue-501-35',
  issueNumber: 501,
  epicSlug: 'epic-a',
  title: 'Implement core pipeline',
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 120,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T10:00:00.000Z',
}

const QUESTION: AgentConversation = {
  kind: 'problem',
  title: 'The migration key is used twice',
  raisedBy: 'implementer',
  context: 'Two tables use the key.',
  request: 'Which table keeps the key?',
  needs: 'The name of one table.',
  messages: [],
  resolved: false,
}

const EPIC: EpicSummary = {
  slug: 'epic-a',
  code: 'E-01',
  title: 'Epic A',
  summary: 'Summary',
  stage: 'prd',
  phase: { status: 'drafting' },
  archiveState: 'active',
  openThreadCount: 0,
  unreadAgentEditCount: 0,
  activeDocType: 'prd',
  githubIssueNumbers: [401],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

const COMMENT: CommentMessageSnapshot = {
  id: 'm-1',
  author: 'human',
  body: 'Clarify',
  createdAt: '2026-11-29T08:00:00.000Z',
}

const REPLY: CommentMessageSnapshot = {
  id: 'm-2',
  author: 'agent',
  body: 'Scoped to v1',
  createdAt: '2026-11-29T10:10:00.000Z',
}

function threadWith(
  id: string,
  thread: Partial<AgentWork['threads'][number]> = {},
): AgentWork['threads'][number] {
  return {
    id,
    epicSlug: 'epic-a',
    docType: 'prd',
    anchor: { quote: 'scope', prefix: '', suffix: '', headingPath: '## Scope' },
    anchorState: 'attached',
    status: 'open',
    messages: [COMMENT, REPLY],
    createdAt: '2026-11-29T08:00:00.000Z',
    updatedAt: '2026-11-29T10:10:00.000Z',
    ...thread,
  }
}

function editWith(
  edit: Partial<AgentWork['agentEdits'][number]> = {},
): AgentWork['agentEdits'][number] {
  return {
    id: 'E-01',
    epicSlug: 'epic-a',
    docType: 'prd',
    kind: 'applied',
    summary: 'Refined error handling section',
    createdAt: '2026-11-29T10:08:00.000Z',
    acknowledged: false,
    ...edit,
  }
}

function agentWorkItem(work: Partial<AgentWork>): DirectorInboxItem | undefined {
  return DirectorInboxItem.fromAgentWork(EPIC, { threads: [], agentEdits: [], ...work })
}

describe('DirectorInboxItem', () => {
  describe('fromSuspendedRun', () => {
    const SUSPENDED: ExecutionRunSummary = {
      ...RUN,
      status: 'suspended',
      waitsFor: { kind: 'question', replies: ['answer'], number: 501, runId: 'issue-501' },
      conversations: [QUESTION],
    }

    it('names the agent that asks above the title of the ticket', () => {
      expect(DirectorInboxItem.fromSuspendedRun(SUSPENDED)?.toSnapshot()).toStrictEqual({
        id: 'execution-suspended:issue-501-35',
        kind: 'execution-suspended',
        urgencyRank: 1,
        title: 'The implementer agent needs an answer',
        subtitle: 'Implement core pipeline',
        deepLink: { screen: 'execution', epicSlug: 'epic-a', issueNumber: 501 },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:00:00.000Z',
        runId: 'issue-501-35',
        issueNumber: 501,
      })
    })

    it.each<{
      readonly situation: string
      readonly conversations: readonly AgentConversation[]
      readonly title: string
    }>([
      {
        situation: '2 unresolved conversations of an agent',
        conversations: [QUESTION, QUESTION, { ...QUESTION, resolved: true }],
        title: 'The implementer agent needs 2 answers',
      },
      {
        situation: 'the unresolved conversations of 2 agents',
        conversations: [QUESTION, { ...QUESTION, raisedBy: 'bugs' }],
        title: 'The agents need 2 answers',
      },
      {
        situation: 'an unresolved conversation of the factory',
        conversations: [
          { ...QUESTION, raisedBy: 'factory', title: 'The AI review ran 5 times without approval' },
        ],
        title: 'The AI review ran 5 times without approval',
      },
      {
        situation: 'no unresolved conversation',
        conversations: [{ ...QUESTION, resolved: true }],
        title: 'The ticket requires your attention',
      },
    ])('has the title "$title" for $situation', ({ conversations, title }) => {
      const item = DirectorInboxItem.fromSuspendedRun({ ...SUSPENDED, conversations })

      expect(item?.toSnapshot().title).toBe(title)
    })

    it.each([
      { kind: 'question', title: 'The implementer agent needs an answer' },
      { kind: 'stopped', title: 'The implementer agent needs an answer' },
      { kind: 'plan', title: 'The plan is ready for your approval' },
      { kind: 'responses', title: 'The fixes are ready for your approval' },
    ] as const)('has the title "$title" for a wait of kind $kind', ({ kind, title }) => {
      const item = DirectorInboxItem.fromSuspendedRun({
        ...SUSPENDED,
        waitsFor: { kind, replies: ['answer'], number: 501, runId: 'issue-501' },
      })

      expect(item?.toSnapshot().title).toBe(title)
    })

    it('shows the number of the ticket when the run has neither a title nor a wait', () => {
      const item = DirectorInboxItem.fromSuspendedRun({
        ...SUSPENDED,
        title: undefined,
        waitsFor: undefined,
        conversations: [],
        reviewFindings: [],
      })

      expect(item?.toSnapshot()).toMatchObject({
        title: 'The ticket requires your attention',
        subtitle: 'Ticket #501',
      })
    })

    it.each([
      { situation: 'is not suspended', run: RUN },
      { situation: 'has a closed issue', run: { ...SUSPENDED, issueClosed: true } },
    ])('needs no attention when the run $situation', ({ run }) => {
      expect(DirectorInboxItem.fromSuspendedRun(run)).toBeUndefined()
    })
  })

  describe('fromFailedRun', () => {
    const FAILED: ExecutionRunSummary = {
      ...RUN,
      status: 'failed',
      failureReason: 'The push was rejected.',
    }

    it('says that the agents failed above the title of the ticket', () => {
      expect(DirectorInboxItem.fromFailedRun(FAILED)?.toSnapshot()).toMatchObject({
        id: 'execution-failed:issue-501-35',
        kind: 'execution-failed',
        title: 'The agents failed to finish the ticket',
        subtitle: 'Implement core pipeline',
      })
    })

    it.each([
      { situation: 'has not failed', run: RUN },
      { situation: 'has a closed issue', run: { ...FAILED, issueClosed: true } },
    ])('needs no attention when the run $situation', ({ run }) => {
      expect(DirectorInboxItem.fromFailedRun(run)).toBeUndefined()
    })
  })

  describe('fromRunToReview', () => {
    const FINISHED: ExecutionRunSummary = {
      ...RUN,
      status: 'completed',
      boardColumn: 'human-review',
      prNumber: 599,
      prUrl: 'https://github.com/NTCoding/living-architecture/pull/599',
    }

    const CHANGE_REQUEST = {
      number: 599,
      title: 'Add extractor pipeline',
      state: 'open',
      isDraft: false,
      url: 'https://github.com/NTCoding/living-architecture/pull/599',
      linkedTicketNumbers: [501],
      updatedAt: '2026-11-29T09:30:00.000Z',
    } as const

    it('names the pull request above the title of the ticket', () => {
      const item = DirectorInboxItem.fromRunToReview(FINISHED, [CHANGE_REQUEST])

      expect(item?.toSnapshot()).toStrictEqual({
        id: 'cr-review:599',
        kind: 'change-request-ready-for-review',
        urgencyRank: 4,
        title: 'Pull request #599 is ready for your review',
        subtitle: 'Implement core pipeline',
        deepLink: { screen: 'execution', epicSlug: 'epic-a', issueNumber: 501 },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:00:00.000Z',
        prNumber: 599,
        prUrl: 'https://github.com/NTCoding/living-architecture/pull/599',
      })
    })

    it.each<{ readonly situation: string; readonly run: Partial<ExecutionRunSummary> }>([
      { situation: 'is not finished', run: { status: 'running' } },
      { situation: 'is not in the review column', run: { boardColumn: 'ai-review' } },
      { situation: 'has a closed issue', run: { issueClosed: true } },
      { situation: 'has no pull request', run: { prNumber: undefined } },
      { situation: 'has no address of its pull request', run: { prUrl: undefined } },
    ])('needs no attention when the run $situation', ({ run }) => {
      expect(DirectorInboxItem.fromRunToReview({ ...FINISHED, ...run }, [])).toBeUndefined()
    })

    it.each(['merged', 'closed'] as const)(
      'needs no attention when the pull request is %s',
      (state) => {
        const item = DirectorInboxItem.fromRunToReview(FINISHED, [{ ...CHANGE_REQUEST, state }])

        expect(item).toBeUndefined()
      },
    )
  })

  describe('fromAgentWork', () => {
    it('links to the newest reply above the title of the epic', () => {
      const item = agentWorkItem({
        threads: [
          threadWith('T-01'),
          threadWith('T-02', {
            docType: 'architecture',
            updatedAt: '2026-11-29T10:20:00.000Z',
          }),
        ],
      })

      expect(item?.toSnapshot()).toStrictEqual({
        id: 'agent-work:epic-a',
        kind: 'prd-agent-reply',
        urgencyRank: 2,
        title: 'The agent replied to 2 of your comments',
        subtitle: 'Epic A',
        deepLink: {
          screen: 'planning-workspace',
          epicSlug: 'epic-a',
          docType: 'architecture',
          threadId: 'T-02',
        },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T10:20:00.000Z',
      })
    })

    it('links to the newest document that the agent changed when it replied to no comment', () => {
      const item = agentWorkItem({
        agentEdits: [
          editWith(),
          editWith({
            id: 'E-02',
            docType: 'delivery',
            createdAt: '2026-11-29T10:09:00.000Z',
          }),
        ],
      })

      expect(item?.toSnapshot()).toMatchObject({
        title: 'The agent changed the delivery plan and the PRD',
        deepLink: { screen: 'planning-workspace', epicSlug: 'epic-a', docType: 'delivery' },
        timestamp: '2026-11-29T10:09:00.000Z',
      })
    })

    it.each<{ readonly title: string; readonly work: Partial<AgentWork> }>([
      {
        title: 'The agent replied to one of your comments',
        work: { threads: [threadWith('T-01')] },
      },
      {
        title: 'The agent replied to one of your comments and changed the PRD',
        work: { threads: [threadWith('T-01')], agentEdits: [editWith()] },
      },
      {
        title: 'The agent replied to one of your comments',
        work: {
          threads: [threadWith('T-01')],
          agentEdits: [editWith({ threadId: 'T-01' })],
        },
      },
      {
        title: 'The agent commented on the PRD',
        work: { threads: [threadWith('T-01', { messages: [REPLY] })] },
      },
      { title: 'The agent changed the PRD', work: { agentEdits: [editWith(), editWith()] } },
      {
        title: 'The agent proposed changes to the PRD',
        work: { agentEdits: [editWith({ kind: 'proposed' })] },
      },
    ])('has the title "$title"', ({ title, work }) => {
      expect(agentWorkItem(work)?.toSnapshot().title).toBe(title)
    })

    it.each<{ readonly situation: string; readonly work: Partial<AgentWork> }>([
      {
        situation: 'the thread is resolved',
        work: { threads: [threadWith('T-01', { status: 'resolved' })] },
      },
      {
        situation: 'the person wrote the newest message',
        work: { threads: [threadWith('T-01', { messages: [COMMENT] })] },
      },
      {
        situation: 'the thread has no messages',
        work: { threads: [threadWith('T-01', { messages: [] })] },
      },
      {
        situation: 'the thread belongs to another epic',
        work: { threads: [threadWith('T-01', { epicSlug: 'epic-b' })] },
      },
      {
        situation: 'the person has seen the change',
        work: { agentEdits: [editWith({ acknowledged: true })] },
      },
      {
        situation: 'the change belongs to another epic',
        work: { agentEdits: [editWith({ epicSlug: 'epic-b' })] },
      },
    ])('needs no attention when $situation', ({ work }) => {
      expect(agentWorkItem(work)).toBeUndefined()
    })
  })

  describe('fromEpicAwaitingApproval', () => {
    it('names the document that is ready above the title of the epic', () => {
      expect(DirectorInboxItem.fromEpicAwaitingApproval(EPIC)?.toSnapshot()).toStrictEqual({
        id: 'stage-approval:epic-a',
        kind: 'stage-approval-ready',
        urgencyRank: 3,
        title: 'The PRD is ready for your approval',
        subtitle: 'Epic A',
        deepLink: { screen: 'planning-workspace', epicSlug: 'epic-a', docType: 'prd' },
        epicSlug: 'epic-a',
        timestamp: '2026-11-29T09:00:00.000Z',
        stage: 'prd',
      })
    })

    it('names the tickets once all of them are on GitHub', () => {
      const item = DirectorInboxItem.fromEpicAwaitingApproval({
        ...EPIC,
        stage: 'task-creation',
        activeDocType: 'delivery',
      })

      expect(item?.toSnapshot().title).toBe('The tickets are ready for your approval')
    })

    it.each<{ readonly situation: string; readonly epic: Partial<EpicSummary> }>([
      { situation: 'the epic is shipped', epic: { archiveState: 'shipped' } },
      {
        situation: 'the agent prepares the first draft',
        epic: {
          phase: { status: 'preparing', preparation: 'first-draft', waitingOn: 'agent' },
        },
      },
      {
        situation: 'planning is complete',
        epic: { stage: 'planning-complete', phase: undefined },
      },
    ])('needs no attention when $situation', ({ epic }) => {
      expect(DirectorInboxItem.fromEpicAwaitingApproval({ ...EPIC, ...epic })).toBeUndefined()
    })
  })
})
