import type {
  AgentEditNoticeSnapshot,
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningAuthorRole,
} from '@software-factory/planning-published-language'
import { describe, expect, it } from 'vitest'
import { resolveAnsweredProposals } from './answered-proposals'

function message(author: PlanningAuthorRole): CommentMessageSnapshot {
  return {
    id: `m-${author}`,
    author,
    body: 'A sentence of the draft.',
    createdAt: '2026-11-30T09:00:00.000Z',
  }
}

function thread(id: string, author: PlanningAuthorRole): CommentThreadSnapshot {
  return {
    id,
    epicSlug: 'epic-a',
    docType: 'problem-definition',
    anchor: { quote: 'A sentence of the draft.', prefix: '', suffix: '', headingPath: '' },
    anchorState: 'attached',
    status: 'open',
    messages: [message(author)],
    createdAt: '2026-11-30T09:00:00.000Z',
    updatedAt: '2026-11-30T09:00:00.000Z',
  }
}

function notice(
  id: string,
  kind: AgentEditNoticeSnapshot['kind'],
  acknowledged: boolean,
  threadId: string | undefined,
): AgentEditNoticeSnapshot {
  return {
    id,
    epicSlug: 'epic-a',
    docType: 'problem-definition',
    kind,
    summary: 'Proposed two other wordings.',
    ...(threadId === undefined ? {} : { threadId }),
    createdAt: '2026-11-30T09:00:00.000Z',
    acknowledged,
  }
}

describe('resolveAnsweredProposals', () => {
  it('retires the proposal of the thread you answered', () => {
    expect(
      resolveAnsweredProposals({
        agentEdits: [notice('E-01', 'proposed', false, 'T-01')],
        threads: [thread('T-01', 'agent')],
        threadId: 'T-01',
      }),
    ).toStrictEqual([notice('E-01', 'proposed', false, 'T-01')])
  })

  it('leaves the proposal of another thread standing on the same document', () => {
    expect(
      resolveAnsweredProposals({
        agentEdits: [
          notice('E-01', 'proposed', false, 'T-01'),
          notice('E-02', 'proposed', false, 'T-02'),
        ],
        threads: [thread('T-01', 'agent'), thread('T-02', 'agent')],
        threadId: 'T-01',
      }),
    ).toStrictEqual([notice('E-01', 'proposed', false, 'T-01')])
  })

  it('leaves a change the agent already made alone, because the draft shows it', () => {
    expect(
      resolveAnsweredProposals({
        agentEdits: [notice('E-01', 'applied', false, 'T-01')],
        threads: [thread('T-01', 'agent')],
        threadId: 'T-01',
      }),
    ).toStrictEqual([])
  })

  it('leaves a proposal already acknowledged alone', () => {
    expect(
      resolveAnsweredProposals({
        agentEdits: [notice('E-01', 'proposed', true, 'T-01')],
        threads: [thread('T-01', 'agent')],
        threadId: 'T-01',
      }),
    ).toStrictEqual([])
  })

  it('retires nothing when you reply in a thread you opened yourself', () => {
    expect(
      resolveAnsweredProposals({
        agentEdits: [notice('E-01', 'proposed', false, 'T-01')],
        threads: [thread('T-01', 'human')],
        threadId: 'T-01',
      }),
    ).toStrictEqual([])
  })

  it('retires nothing when the thread is no longer on the page', () => {
    expect(
      resolveAnsweredProposals({
        agentEdits: [notice('E-01', 'proposed', false, 'T-01')],
        threads: [],
        threadId: 'T-99',
      }),
    ).toStrictEqual([])
  })
})
