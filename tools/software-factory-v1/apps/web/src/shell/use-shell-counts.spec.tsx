import type { ExecutionRunSummary } from '@software-factory/execution-telemetry-published-language'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../runtime/__fixtures__/memory-storage'
import { FactoryClientProvider } from '../runtime/factory-context'
import { LocalFactoryClient } from '../runtime/local-factory-client'
import { useShellCounts } from './use-shell-counts'

const RUN: ExecutionRunSummary = {
  runId: 'issue-409',
  issueNumber: 409,
  status: 'running',
  boardColumn: 'implementing',
  totalDurationSeconds: 60,
  conversations: [],
  reviewFindings: [],
  steps: [],
  verdicts: [],
  updatedAt: '2026-11-29T09:00:00.000Z',
}

async function countsWith(...runs: readonly ExecutionRunSummary[]) {
  const client = new LocalFactoryClient({
    storage: createMemoryStorage(),
    telemetrySeed: { runs, spansByRun: {}, toolCallsByRun: {}, transcriptsByRun: {} },
  })
  vi.spyOn(client, 'getInbox').mockResolvedValue({ unreadCount: 7, items: [] })
  const { result } = renderHook(useShellCounts, {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <FactoryClientProvider client={client}>{children}</FactoryClientProvider>
    ),
  })
  await waitFor(() => {
    expect(result.current).toBeDefined()
  })
  return result.current
}

describe('useShellCounts', () => {
  it('counts the started tickets, which includes the ones in Your Review', async () => {
    const counts = await countsWith(
      RUN,
      { ...RUN, runId: 'issue-411', issueNumber: 411, status: 'suspended' },
      {
        ...RUN,
        runId: 'issue-407',
        issueNumber: 407,
        status: 'completed',
        boardColumn: 'human-review',
      },
    )

    expect(counts?.inProgressCount).toBe(3)
  })

  it.each<{ readonly situation: string; readonly run: Partial<ExecutionRunSummary> }>([
    { situation: 'has not started', run: { status: 'queued', boardColumn: 'queued' } },
    { situation: 'is closed', run: { issueClosed: true } },
  ])('leaves out a ticket that $situation', async ({ run }) => {
    const counts = await countsWith({ ...RUN, ...run })

    expect(counts?.inProgressCount).toBe(0)
  })

  it('counts the items of the inbox', async () => {
    const counts = await countsWith()

    expect(counts?.inboxUnreadCount).toBe(7)
  })
})
