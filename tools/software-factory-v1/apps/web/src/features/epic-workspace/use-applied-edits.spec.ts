import type {
  AgentEditNoticeSnapshot,
  PlanningDocumentType,
} from '@software-factory/planning-published-language'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useAppliedEdits, type AppliedEdits } from './use-applied-edits'

function edit(overrides: Partial<AgentEditNoticeSnapshot> = {}): AgentEditNoticeSnapshot {
  return {
    id: 'E-01',
    epicSlug: 'invoice-export',
    docType: 'prd',
    kind: 'applied',
    summary: 'Added the scope.',
    createdAt: '2026-11-28T10:13:00.000Z',
    acknowledged: false,
    ...overrides,
  }
}

type AcknowledgeEdit = (noticeId: string) => Promise<void>

interface ShownDocument {
  readonly agentEdits: readonly AgentEditNoticeSnapshot[]
  readonly docType: PlanningDocumentType
}

function showPrd(
  agentEdits: readonly AgentEditNoticeSnapshot[],
  onAcknowledgeEdit = vi.fn<AcknowledgeEdit>(async () => undefined),
): {
  readonly applied: () => AppliedEdits
  readonly shownIds: () => readonly string[]
  readonly showAgain: (agentEdits: readonly AgentEditNoticeSnapshot[]) => void
  readonly onAcknowledgeEdit: typeof onAcknowledgeEdit
} {
  const initialProps: ShownDocument = { agentEdits, docType: 'prd' }
  const { result, rerender } = renderHook(
    (shown: ShownDocument) => useAppliedEdits(shown.agentEdits, shown.docType, onAcknowledgeEdit),
    { initialProps },
  )
  return {
    applied: () => result.current,
    shownIds: () => result.current.edits.map(({ id }) => id),
    showAgain: (nextEdits) => {
      rerender({ agentEdits: nextEdits, docType: 'prd' })
    },
    onAcknowledgeEdit,
  }
}

describe('useAppliedEdits', () => {
  it('shows a new change of the agent and acknowledges it', () => {
    const { shownIds, onAcknowledgeEdit } = showPrd([edit()])

    expect(shownIds()).toStrictEqual(['E-01'])
    expect(onAcknowledgeEdit).toHaveBeenCalledWith('E-01')
  })

  it.each([
    { reason: 'is about another document', overrides: { docType: 'architecture' as const } },
    { reason: 'is only proposed', overrides: { kind: 'proposed' as const } },
    { reason: 'was acknowledged before', overrides: { acknowledged: true } },
  ])('skips a change that $reason', ({ overrides }) => {
    const { shownIds, onAcknowledgeEdit } = showPrd([edit(overrides)])

    expect(shownIds()).toStrictEqual([])
    expect(onAcknowledgeEdit).not.toHaveBeenCalled()
  })

  it('keeps a change on the page after it is acknowledged', () => {
    const { shownIds, showAgain, onAcknowledgeEdit } = showPrd([edit()])

    showAgain([edit({ acknowledged: true })])

    expect(shownIds()).toStrictEqual(['E-01'])
    expect(onAcknowledgeEdit).toHaveBeenCalledTimes(1)
  })

  it('adds a later change to the changes that are shown', () => {
    const { shownIds, showAgain } = showPrd([edit()])

    showAgain([edit({ acknowledged: true }), edit({ id: 'E-02' })])

    expect(shownIds()).toStrictEqual(['E-01', 'E-02'])
  })

  it('doesn’t show a closed change again', () => {
    const { applied, shownIds, showAgain } = showPrd([edit()])

    act(() => {
      applied().close()
    })
    showAgain([edit()])

    expect(shownIds()).toStrictEqual([])
  })

  it('still shows a change when the factory refuses to acknowledge it', async () => {
    const refuse = vi.fn<AcknowledgeEdit>(async () => {
      throw new RangeError('The epic changed at the same moment.')
    })
    const { shownIds } = showPrd([edit()], refuse)

    await act(async () => undefined)

    expect(shownIds()).toStrictEqual(['E-01'])
  })
})
