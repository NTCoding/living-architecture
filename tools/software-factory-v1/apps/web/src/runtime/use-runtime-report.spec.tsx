import { act, renderHook } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { subscribedFactoryClient } from '../shell/__fixtures__/subscribed-factory-client'
import { createMemoryStorage } from './__fixtures__/memory-storage'
import type { FactoryClient, FactoryRuntimeReport } from './factory-client'
import { LocalFactoryClient } from './local-factory-client'
import { RuntimeReportProvider, useRuntimeReport } from './use-runtime-report'

const NOW = new Date('2026-11-29T09:00:00.000Z')
const TIME_BETWEEN_READS = 5_000

const WITHOUT_AGENT: FactoryRuntimeReport = {
  environment: 'repository',
  readOnly: false,
  agentMode: 'connected',
  agentLastSeenAt: null,
}

const WITH_AGENT: FactoryRuntimeReport = {
  ...WITHOUT_AGENT,
  agentLastSeenAt: '2026-11-29T09:00:04.000Z',
}

class FactoryStoppedError extends Error {
  constructor() {
    super('The factory has stopped.')
    this.name = 'FactoryStoppedError'
  }
}

function renderReport(getRuntimeReport: FactoryClient['getRuntimeReport']) {
  const client: FactoryClient = {
    ...subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
    ),
    getRuntimeReport,
  }
  return renderHook(() => useRuntimeReport(), {
    wrapper: ({ children }: Readonly<{ readonly children: ReactNode }>): ReactElement => (
      <RuntimeReportProvider client={client} refreshTick={0}>
        {children}
      </RuntimeReportProvider>
    ),
  })
}

async function passTime(milliseconds: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

describe('useRuntimeReport', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('knows nothing until the factory answers', () => {
    const { result } = renderReport(() => new Promise(() => undefined))

    expect(result.current).toBeUndefined()
  })

  it('knows nothing when the page shows the examples', async () => {
    const { result } = renderReport(undefined)

    await passTime(TIME_BETWEEN_READS)

    expect(result.current).toBeUndefined()
  })

  it('knows the report and the time at which the page read it', async () => {
    const { result } = renderReport(async () => WITHOUT_AGENT)

    await passTime(0)

    expect(result.current).toStrictEqual({ report: WITHOUT_AGENT, readAt: NOW.getTime() })
  })

  it('reads again after 5 seconds, so that the page sees an agent that connects', async () => {
    const read = vi
      .fn<() => Promise<FactoryRuntimeReport>>()
      .mockResolvedValueOnce(WITHOUT_AGENT)
      .mockResolvedValue(WITH_AGENT)
    const { result } = renderReport(read)

    await passTime(TIME_BETWEEN_READS)

    expect(result.current).toStrictEqual({
      report: WITH_AGENT,
      readAt: NOW.getTime() + TIME_BETWEEN_READS,
    })
  })

  it('keeps the last report when a later read fails', async () => {
    const read = vi
      .fn<() => Promise<FactoryRuntimeReport>>()
      .mockResolvedValueOnce(WITH_AGENT)
      .mockRejectedValue(new FactoryStoppedError())
    const { result } = renderReport(read)

    await passTime(TIME_BETWEEN_READS)

    expect(read).toHaveBeenCalledTimes(2)
    expect(result.current?.report).toStrictEqual(WITH_AGENT)
  })

  it('stops reading when the person leaves the page', async () => {
    const read = vi.fn<() => Promise<FactoryRuntimeReport>>().mockResolvedValue(WITH_AGENT)
    const { unmount } = renderReport(read)
    await passTime(0)

    unmount()
    await passTime(TIME_BETWEEN_READS)

    expect(read).toHaveBeenCalledTimes(1)
  })
})
